import { IsString, IsOptional, IsEnum, IsArray, IsInt, Min } from 'class-validator';
import { Priority, RequirementStatus, ChangeState } from '@prisma/client';
import type { AcceptanceCriterion } from './create-requirement.dto';

export class UpdateRequirementDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(Priority)
  priority?: Priority;

  @IsOptional()
  @IsEnum(RequirementStatus)
  status?: RequirementStatus;

  @IsOptional()
  @IsEnum(ChangeState)
  changeState?: ChangeState;

  // Accepts plain strings (legacy) or checkable criterion objects.
  // Sanitized/normalized by the service; element type is a union so we only
  // assert the array shape here.
  @IsOptional()
  @IsArray()
  acceptanceCriteria?: Array<string | AcceptanceCriterion>;

  @IsOptional()
  @IsInt()
  @Min(0)
  order?: number;
}
