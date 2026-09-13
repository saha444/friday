import { IsString, IsNotEmpty, IsOptional, IsEnum, IsArray, IsInt, Min } from 'class-validator';
import { Priority, RequirementStatus, ChangeState } from '@prisma/client';

/**
 * A checkable acceptance criterion used to track a requirement's fulfilment.
 * Legacy data may store plain strings; the service normalizes those into this
 * shape on read (text + done + completedAt).
 */
export interface AcceptanceCriterion {
  text: string;
  done?: boolean;
  completedAt?: string | null;
}

export class CreateRequirementDto {
  @IsOptional()
  @IsString()
  identifier?: string;

  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  description!: string;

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
