// Early recordings can describe a different simulation. Keep them out of
// the active match and send only fully checked snapshots to Classic Theater.
const ReplayRecovery = (() => {
  const description = "Recover a v52 match with its original checksums. The file stays on this device.";
  let current;
  function stop(message = description) {
    if (!current) return;
    const {worker, url, timer, status, button, pick} = current;
    current = null;
    clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(url);
    status.textContent = message;
    button.textContent = "Recover v52 replay";
    pick.disabled = false;
  }
  function listen() {
    stop();
    const button = $("thRecover"), pick = $("thLegacy"), status = $("thRecoveryStatus");
    status.textContent = description;
    button.onclick = () => current ? stop() : pick.click();
    pick.onchange = () => {
      const file = pick.files[0];
      pick.value = "";
      if (!file || current) return;
      if (file.size > SalvoCapture.MAX_FILE || !file.size) {
        status.textContent = "Choose a recording between 1 byte and 96 MiB.";
        return;
      }
      let url;
      try {
        const source = ["@@SALVO_ASSET:replay/v52.js@@", "@@SALVO_ASSET:replay/restore-worker.js@@"]
          .map(encoded => Uint8Array.from(atob(encoded), c => c.charCodeAt(0)));
        url = URL.createObjectURL(new Blob([source[0], "\n", source[1]], {type:"text/javascript"}));
        const worker = new Worker(url);
        const timer = setTimeout(() => stop("Verification timed out. Try the offline recovery tool."), 90000);
        current = {worker, url, timer, button, pick, status};
        button.textContent = "Cancel recovery";
        pick.disabled = true;
        status.textContent = "Checking the original match and preparing playback…";
        worker.onerror = event => {
          event.preventDefault();
          if (current?.worker === worker) stop("The recovery worker could not run. Try the offline recovery tool.");
        };
        worker.onmessage = ({data}) => {
          if (current?.worker !== worker) return;
          if (!button.isConnected || TAB !== "career" || STATE !== "menu") return stop();
          if (data.error) return stop(data.error);
          stop();
          try {
            const recording = unpackReplay(new TextDecoder().decode(data.output));
            if (!recording.capture) throw new Error("Missing playback frames");
            status.textContent = "Match verified. Use Save file in Theater to keep a converted copy.";
            openTheater(recording);
            toast("Earlier match verified. Save file keeps a Classic copy.");
          } catch (error) {
            status.textContent = "Could not open the recovered frames. " + error.message;
          }
        };
        worker.postMessage({file, module64:"/*@@SALVO_REPLAY_WASM@@*/"});
      } catch (error) {
        if (current) stop();
        else if (url) URL.revokeObjectURL(url);
        status.textContent = "Could not start replay recovery. " + error.message;
      }
    };
  }
  return {listen, stop};
})();
