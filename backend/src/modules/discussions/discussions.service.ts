import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../../database/prisma.service';
import { CreateDiscussionDto, AddReplyDto, UpdateDiscussionStatusDto } from './dto/discussion.dto';
import { DiscussionStatus } from '@prisma/client';

@Injectable()
export class DiscussionsService {
  private readonly logger = new Logger(DiscussionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getBandDiscussions(bandId: string, filePath?: string, status?: DiscussionStatus) {
    return this.prisma.discussion.findMany({
      where: {
        bandId,
        ...(filePath ? { filePath } : {}),
        ...(status ? { status } : {}),
      },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
        _count: {
          select: { replies: true, concerns: true },
        },
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getDiscussion(bandId: string, discussionId: string) {
    const discussion = await this.prisma.discussion.findFirst({
      where: { id: discussionId, bandId },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
        replies: {
          include: {
            author: {
              select: { id: true, username: true, displayName: true, avatarUrl: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        concerns: true,
      },
    });

    if (!discussion) throw new NotFoundException('Discussion not found');
    return discussion;
  }

  async createDiscussion(bandId: string, userId: string, dto: CreateDiscussionDto) {
    let fingerprint: string | null = null;
    if (dto.codeContext) {
      fingerprint = createHash('sha256')
        .update(dto.codeContext.trim().replace(/\r\n/g, '\n'))
        .digest('hex');
    }

    return this.prisma.discussion.create({
      data: {
        bandId,
        authorId: userId,
        title: dto.title,
        description: dto.description,
        type: dto.type,
        priority: dto.priority,
        filePath: dto.filePath,
        startLine: dto.startLine,
        endLine: dto.endLine,
        codeContext: dto.codeContext,
        codeFingerprint: fingerprint,
        anchorConfidence: dto.codeContext ? 1.0 : null,
        branch: dto.branch,
        commitSha: dto.commitSha,
      },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
      },
    });
  }

  async addReply(discussionId: string, userId: string, dto: AddReplyDto) {
    const discussion = await this.prisma.discussion.findUnique({ where: { id: discussionId } });
    if (!discussion) throw new NotFoundException('Discussion not found');

    return this.prisma.discussionReply.create({
      data: {
        discussionId,
        authorId: userId,
        content: dto.content,
      },
      include: {
        author: {
          select: { id: true, username: true, displayName: true, avatarUrl: true },
        },
      },
    });
  }

  async updateStatus(discussionId: string, userId: string, dto: UpdateDiscussionStatusDto) {
    const discussion = await this.prisma.discussion.findUnique({ where: { id: discussionId } });
    if (!discussion) throw new NotFoundException('Discussion not found');

    const isResolved = dto.status === DiscussionStatus.RESOLVED;
    return this.prisma.discussion.update({
      where: { id: discussionId },
      data: {
        status: dto.status,
        resolvedAt: isResolved ? new Date() : null,
        resolvedById: isResolved ? userId : null,
      },
    });
  }
}
