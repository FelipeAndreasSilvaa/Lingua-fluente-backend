import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class AnalyzeSentenceDto {
  @IsString()
  @IsNotEmpty({ message: 'Sentence cannot be empty' })
  @MaxLength(1000, { message: 'Sentence is too long' })
  sentence: string;
}
