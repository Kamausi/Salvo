// Loaded only by the local recovery button. The page supplies the archived
// module. A recording contributes JSON data only, never script or WASM bytes.
self.onmessage = async ({data: {file, module64}}) => {
  try {
    if (!self.crypto?.subtle) throw new Error("Use a local file, localhost or HTTPS to verify the original simulation.");
    const bytes = Uint8Array.from(atob(module64), c => c.charCodeAt(0));
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
    if (Array.from(digest, x => x.toString(16).padStart(2, "0")).join("") !== SalvoV52.sha256)
      throw new Error("The original simulation failed verification.");
    const input = JSON.parse(await file.text());
    const capture = SalvoV52.convert(input, bytes);
    // Send one transferable buffer back. Release the simulation before the
    // main thread allocates the typed arrays used by the capture player.
    const output = new TextEncoder().encode(JSON.stringify(capture));
    self.postMessage({output}, [output.buffer]);
  } catch (err) {
    self.postMessage({error: err instanceof SyntaxError ? "Invalid recording JSON." : String(err.message).slice(0,180)});
  }
};
