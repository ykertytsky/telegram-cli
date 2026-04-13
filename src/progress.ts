/** Status lines for long operations; uses stderr so stdout stays pipe-friendly. */
export function progress(message: string): void {
  process.stderr.write(`${message}\n`);
}
