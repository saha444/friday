import {
  Controller,
  Get,
  Post,
  Body,
  Param,
} from '@nestjs/common';
import type { User } from '@prisma/client';
import { ArchitectureService, type ArchitectureGraphInput } from './architecture.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('bands/:bandId/architecture')
export class ArchitectureController {
  constructor(private readonly architectureService: ArchitectureService) {}

  @Get()
  async getArchitecture(@Param('bandId') bandId: string) {
    return this.architectureService.getArchitecture(bandId);
  }

  @Post('versions')
  async saveVersion(
    @Param('bandId') bandId: string,
    @CurrentUser() user: User,
    @Body() input: ArchitectureGraphInput,
  ) {
    return this.architectureService.saveVersion(bandId, user.id, input);
  }

  @Post('approve')
  async approveArchitecture(
    @Param('bandId') bandId: string,
    @CurrentUser() user: User,
  ) {
    return this.architectureService.approveArchitecture(bandId, user.id);
  }
}
