export interface SuggestTaskInput {
  input: string;
}

export interface SuggestTaskDto {
  rawInput: string;
  suggestedTitle: string;
  suggestedDescription: string;
}
