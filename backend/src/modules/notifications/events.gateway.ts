import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  OnGatewayConnection,
  OnGatewayDisconnect,
  ConnectedSocket,
  MessageBody,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';

@WebSocketGateway({
  cors: {
    origin: '*',
    credentials: true,
  },
  namespace: '/',
})
export class EventsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(EventsGateway.name);
  private userSocketMap = new Map<string, Set<string>>(); // userId -> Set<socketId>
  private bandSockets = new Map<string, Map<string, { userId: string; username: string }>>(); // bandId -> userId -> member

  constructor(
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  handleConnection(client: Socket) {
    try {
      // Extract token from cookie or handshake auth
      const cookieHeader = client.handshake.headers.cookie;
      let token: string | undefined = client.handshake.auth?.token;

      if (!token && cookieHeader) {
        const match = cookieHeader.match(/friday_token=([^;]+)/);
        if (match) token = match[1];
      }

      if (token) {
        const secret = this.configService.get<string>('JWT_SECRET');
        const decoded = this.jwtService.verify(token, { secret });
        client.data.user = decoded;

        const userId = decoded.sub || decoded.id;
        if (userId) {
          client.data.userId = userId;
          client.data.username = decoded.username || userId;
          if (!this.userSocketMap.has(userId)) {
            this.userSocketMap.set(userId, new Set());
          }
          this.userSocketMap.get(userId)!.add(client.id);
          // Join user's personal room
          client.join(`user:${userId}`);
          this.logger.debug(`Socket connected for user ${userId}: ${client.id}`);
        }
      } else {
        this.logger.debug(`Anonymous socket connected: ${client.id}`);
      }
    } catch (err: any) {
      this.logger.debug(`Socket connection unauthenticated: ${err.message}`);
    }
  }

  handleDisconnect(client: Socket) {
    const userId = client.data.userId;
    if (userId && this.userSocketMap.has(userId)) {
      const sockets = this.userSocketMap.get(userId)!;
      sockets.delete(client.id);
      if (sockets.size === 0) {
        this.userSocketMap.delete(userId);
      }
    }
    for (const [bandId, members] of this.bandSockets) {
      if (members.has(userId)) {
        members.delete(userId);
        this.emitPresence(bandId);
      }
    }
    this.logger.debug(`Socket disconnected: ${client.id}`);
  }

  private emitPresence(bandId: string) {
    const members = this.bandSockets.get(bandId);
    const payload = members
      ? [...members.values()].map(({ userId, username }) => ({ userId, username }))
      : [];
    this.server?.to(`band:${bandId}`).emit('canvas:presence', { bandId, members: payload });
  }

  @SubscribeMessage('join:band')
  handleJoinBand(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { bandId: string },
  ) {
    if (data?.bandId) {
      client.join(`band:${data.bandId}`);
      const userId = client.data.userId;
      if (userId) {
        if (!this.bandSockets.has(data.bandId)) {
          this.bandSockets.set(data.bandId, new Map());
        }
        this.bandSockets.get(data.bandId)!.set(userId, {
          userId,
          username: client.data.username || userId,
        });
        this.emitPresence(data.bandId);
      }
      this.logger.debug(`Socket ${client.id} joined room band:${data.bandId}`);
      return { status: 'joined', room: `band:${data.bandId}` };
    }
    return { status: 'error', message: 'Missing bandId' };
  }

  @SubscribeMessage('leave:band')
  handleLeaveBand(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { bandId: string },
  ) {
    if (data?.bandId) {
      client.leave(`band:${data.bandId}`);
      const userId = client.data.userId;
      if (userId) {
        this.bandSockets.get(data.bandId)?.delete(userId);
        this.emitPresence(data.bandId);
      }
      this.logger.debug(`Socket ${client.id} left room band:${data.bandId}`);
      return { status: 'left', room: `band:${data.bandId}` };
    }
    return { status: 'error', message: 'Missing bandId' };
  }

  /** Currently-connected members of a band (for "active edits" awareness). */
  getBandPresence(bandId: string): Array<{ userId: string; username: string }> {
    return [...(this.bandSockets.get(bandId)?.values() ?? [])];
  }

  /** Emit to all members of a band */
  emitToBand(bandId: string, event: string, payload: unknown) {
    if (this.server) {
      this.server.to(`band:${bandId}`).emit(event, payload);
    }
  }

  /** Emit to a specific user */
  emitToUser(userId: string, event: string, payload: unknown) {
    if (this.server) {
      this.server.to(`user:${userId}`).emit(event, payload);
    }
  }

  /** Broadcast to all connected clients */
  broadcast(event: string, payload: unknown) {
    if (this.server) {
      this.server.emit(event, payload);
    }
  }
}
