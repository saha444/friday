import 'reflect-metadata';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { DiscussionsService } from './discussions.service';
import { DiscussionStatus, BandMemberRole } from '@prisma/client';

describe('DiscussionsService', () => {
  let service: DiscussionsService;
  let mockPrisma: any;
  let mockEvents: any;

  beforeEach(() => {
    mockPrisma = {
      discussion: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      discussionReply: {
        create: vi.fn(),
      },
      bandMembership: {
        findUnique: vi.fn(),
      },
    };
    mockEvents = { emitToBand: vi.fn() };
    service = new DiscussionsService(mockPrisma, mockEvents);
  });

  it('builds a case-insensitive chat search across title, description, code and replies', async () => {
    mockPrisma.discussion.findMany.mockResolvedValue([]);

    await service.getBandDiscussions('band-1', undefined, undefined, '  redis pool  ');

    expect(mockPrisma.discussion.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          bandId: 'band-1',
          OR: [
            { title: { contains: 'redis pool', mode: 'insensitive' } },
            { description: { contains: 'redis pool', mode: 'insensitive' } },
            { codeContext: { contains: 'redis pool', mode: 'insensitive' } },
            { replies: { some: { content: { contains: 'redis pool', mode: 'insensitive' } } } },
          ],
        }),
      }),
    );
  });

  it('omits the search filter when search is blank or absent', async () => {
    mockPrisma.discussion.findMany.mockResolvedValue([]);

    await service.getBandDiscussions('band-1', 'src/a.ts', DiscussionStatus.OPEN, '   ');

    const where = mockPrisma.discussion.findMany.mock.calls[0][0].where;
    expect(where.OR).toBeUndefined();
    expect(where.filePath).toBe('src/a.ts');
    expect(where.status).toBe(DiscussionStatus.OPEN);
  });

  it('filters to anchored discussions (filePath not null) when anchored=true', async () => {
    mockPrisma.discussion.findMany.mockResolvedValue([]);

    await service.getBandDiscussions('band-1', undefined, undefined, undefined, true);

    const where = mockPrisma.discussion.findMany.mock.calls[0][0].where;
    expect(where.filePath).toEqual({ not: null });
  });

  describe('realtime events', () => {
    it('createDiscussion broadcasts discussion:created with the flattened author', async () => {
      mockPrisma.discussion.create.mockResolvedValue({
        id: 'disc-new',
        bandId: 'band-1',
        title: 'Anchor question',
        filePath: 'src/a.ts',
        author: { id: 'u1', displayName: 'Alice', signatureColor: '#9775fa' },
      });

      const created = await service.createDiscussion('band-1', 'u1', {
        title: 'Anchor question',
        filePath: 'src/a.ts',
      } as any);

      expect(mockEvents.emitToBand).toHaveBeenCalledWith('band-1', 'discussion:created', {
        ...created,
        author: expect.objectContaining({ id: 'u1', displayName: 'Alice' }),
      });
    });

    it('addReply broadcasts discussion:reply with the discussion id', async () => {
      mockPrisma.discussion.findUnique.mockResolvedValue({ id: 'disc-1', bandId: 'band-1' });
      mockPrisma.discussionReply.create.mockResolvedValue({
        id: 'reply-1',
        discussionId: 'disc-1',
        content: 'On it.',
        author: { id: 'u2', displayName: 'Bob', signatureColor: '#4dabf7' },
      });

      await service.addReply('disc-1', 'u2', { content: 'On it.' });

      expect(mockEvents.emitToBand).toHaveBeenCalledWith('band-1', 'discussion:reply', {
        discussionId: 'disc-1',
        reply: expect.objectContaining({ id: 'reply-1', content: 'On it.' }),
      });
    });
  });

  describe('deleteDiscussion', () => {
    beforeEach(() => {
      mockPrisma.discussion.findFirst.mockResolvedValue({
        id: 'disc-1',
        bandId: 'band-1',
      });
    });

    it('lets a Band Admin (creator/lead) delete the discussion', async () => {
      mockPrisma.bandMembership.findUnique.mockResolvedValue({
        id: 'mem-1',
        role: BandMemberRole.ADMIN,
      });
      mockPrisma.discussion.delete.mockResolvedValue({ id: 'disc-1' });

      const res = await service.deleteDiscussion('band-1', 'admin-1', 'disc-1');

      expect(mockPrisma.discussion.delete).toHaveBeenCalledWith({ where: { id: 'disc-1' } });
      expect(res).toEqual({ success: true });
      expect(mockEvents.emitToBand).toHaveBeenCalledWith('band-1', 'discussion:deleted', {
        id: 'disc-1',
      });
    });

    it('forbids a regular MEMBER from deleting', async () => {
      mockPrisma.bandMembership.findUnique.mockResolvedValue({
        id: 'mem-2',
        role: BandMemberRole.MEMBER,
      });

      await expect(
        service.deleteDiscussion('band-1', 'member-1', 'disc-1'),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.discussion.delete).not.toHaveBeenCalled();
    });

    it('forbids a non-member from deleting', async () => {
      mockPrisma.bandMembership.findUnique.mockResolvedValue(null);

      await expect(
        service.deleteDiscussion('band-1', 'outsider-1', 'disc-1'),
      ).rejects.toThrow(ForbiddenException);
    });

    it('throws 404 for a discussion in another band or that does not exist', async () => {
      mockPrisma.discussion.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteDiscussion('band-1', 'admin-1', 'missing'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
