/**
 * Bridge between the command executor (plain module) and the React shell.
 *
 * The shell registers its router and chat controls here, so command handlers can
 * navigate and stop generation without importing components or creating a
 * circular import with the chat store.
 */

interface CommandHost {
  navigate: (path: string) => void;
  stopChat: () => void;
}

let host: CommandHost = {
  navigate: () => undefined,
  stopChat: () => undefined,
};

export function registerCommandHost(next: Partial<CommandHost>): void {
  host = { ...host, ...next };
}

export function hostNavigate(path: string): void {
  host.navigate(path);
}

export function hostStopChat(): void {
  host.stopChat();
}
