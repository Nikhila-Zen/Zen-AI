// Slash command handlers that can be shared between edge functions
// Most command processing should happen directly in edge functions

export interface SlashCommand {
  command: string;
  description: string;
  handler: (payload: any) => Promise<string>;
}

// Only keep minimal shared utilities here
// Complex command processing should be in edge functions