export class MuMuError extends Error {
  readonly args: string[];
  readonly stderr: string;

  constructor(args: string[], message: string, stderr = "") {
    super(`MuMuManager ${args.join(" ")} failed: ${message}`);
    this.name = "MuMuError";
    this.args = args;
    this.stderr = stderr;
  }
}
