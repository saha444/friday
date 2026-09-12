import {
  Controller,
  Post,
  Body,
} from '@nestjs/common';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('analyze-prd')
  async analyzePrd(@Body('content') content: string) {
    return this.aiService.analyzePrd(content);
  }

  @Post('generate-architecture')
  async generateArchitecture(@Body('content') content: string) {
    return this.aiService.generateArchitectureFromPrd(content);
  }

  @Post('explain-code')
  async explainCode(
    @Body('code') code: string,
    @Body('language') language?: string,
  ) {
    return this.aiService.explainCode(code, language);
  }
}
