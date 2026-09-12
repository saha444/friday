import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';

export interface ArchitectureGraphInput {
  changeSummary?: string;
  isAiGenerated?: boolean;
  nodes: Array<{
    nodeId: string;
    label: string;
    type?: string;
    description?: string;
    technology?: string;
    positionX: number;
    positionY: number;
    data?: any;
  }>;
  edges: Array<{
    edgeId: string;
    source: string;
    target: string;
    label?: string;
    relationshipType?: string;
    animated?: boolean;
    data?: any;
  }>;
}

@Injectable()
export class ArchitectureService {
  private readonly logger = new Logger(ArchitectureService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getArchitecture(bandId: string) {
    let arch = await this.prisma.architecture.findUnique({
      where: { bandId },
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 5,
        },
      },
    });

    if (!arch) {
      arch = await this.prisma.architecture.create({
        data: { bandId },
        include: { versions: true },
      });
    }

    let currentVersion = null;
    if (arch.currentVersionId) {
      currentVersion = await this.prisma.architectureVersion.findUnique({
        where: { id: arch.currentVersionId },
        include: { nodes: true, edges: true },
      });
    } else if (arch.versions.length > 0) {
      currentVersion = await this.prisma.architectureVersion.findUnique({
        where: { id: arch.versions[0].id },
        include: { nodes: true, edges: true },
      });
    }

    return {
      ...arch,
      currentVersion,
    };
  }

  async saveVersion(bandId: string, userId: string, input: ArchitectureGraphInput) {
    const arch = await this.prisma.architecture.findUnique({ where: { bandId } });
    if (!arch) throw new NotFoundException('Architecture not found for Band');

    const lastVersion = await this.prisma.architectureVersion.findFirst({
      where: { architectureId: arch.id },
      orderBy: { versionNumber: 'desc' },
    });
    const versionNumber = (lastVersion?.versionNumber ?? 0) + 1;

    const version = await this.prisma.architectureVersion.create({
      data: {
        architectureId: arch.id,
        versionNumber,
        changeSummary: input.changeSummary,
        isAiGenerated: input.isAiGenerated ?? false,
        createdById: userId,
        nodes: {
          create: input.nodes.map((n) => ({
            nodeId: n.nodeId,
            label: n.label,
            type: n.type || 'default',
            description: n.description,
            technology: n.technology,
            positionX: n.positionX,
            positionY: n.positionY,
            data: n.data,
          })),
        },
        edges: {
          create: input.edges.map((e) => ({
            edgeId: e.edgeId,
            source: e.source,
            target: e.target,
            label: e.label,
            relationshipType: e.relationshipType,
            animated: e.animated ?? false,
            data: e.data,
          })),
        },
      },
      include: { nodes: true, edges: true },
    });

    await this.prisma.architecture.update({
      where: { id: arch.id },
      data: { currentVersionId: version.id },
    });

    return version;
  }

  async approveArchitecture(bandId: string, userId: string) {
    const arch = await this.prisma.architecture.findUnique({ where: { bandId } });
    if (!arch) throw new NotFoundException('Architecture not found');

    return this.prisma.architecture.update({
      where: { id: arch.id },
      data: {
        isApproved: true,
        approvedAt: new Date(),
        approvedById: userId,
      },
    });
  }
}
