// Optional peer-to-peer voice chat (WebRTC full mesh, fine for ≤6 players). Audio never touches our servers;
// only signalling (SDP) goes through RTDB paths that the rules limit to the two players involved.
// Uses non-trickle ICE (wait for gathering) so each side needs exactly one signalling write.
import { ref, set, onValue, remove } from "firebase/database";
import { db } from "../firebase";
import { api } from "../api";

const waitIce = (pc) => new Promise((res) => {
  if (pc.iceGatheringState === "complete") return res();
  const t = setTimeout(res, 4000);
  pc.addEventListener("icegatheringstatechange", () => { if (pc.iceGatheringState === "complete") { clearTimeout(t); res(); } });
});

export async function startVoice({ matchId, uid, peers }) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
  const { iceServers } = await api.getIceServers().catch(() => ({ iceServers: [{ urls: ["stun:stun.l.google.com:19302"] }] }));
  const pcs = new Map(); const audios = new Map(); const unsubs = [];
  const root = document.createElement("div"); root.style.display = "none"; document.body.appendChild(root);

  const mkPc = (peer) => {
    const pc = new RTCPeerConnection({ iceServers });
    stream.getTracks().forEach((t) => pc.addTrack(t, stream));
    pc.ontrack = (e) => { let a = audios.get(peer); if (!a) { a = new Audio(); a.autoplay = true; audios.set(peer, a); root.appendChild(a); } a.srcObject = e.streams[0]; a.play().catch(() => {}); };
    pcs.set(peer, pc); return pc;
  };
  const send = (to, msg) => set(ref(db, `matches/${matchId}/voice/${to}/${uid}`), JSON.stringify(msg));

  for (const peer of peers) {
    unsubs.push(onValue(ref(db, `matches/${matchId}/voice/${uid}/${peer}`), async (s) => {
      if (!s.val()) return;
      let msg; try { msg = JSON.parse(s.val()); } catch { return; }
      try {
        if (msg.kind === "offer") {
          const pc = pcs.get(peer) || mkPc(peer);
          await pc.setRemoteDescription({ type: "offer", sdp: msg.sdp });
          await pc.setLocalDescription(await pc.createAnswer()); await waitIce(pc);
          await send(peer, { kind: "answer", sdp: pc.localDescription.sdp });
        } else if (msg.kind === "answer") {
          const pc = pcs.get(peer);
          if (pc && pc.signalingState === "have-local-offer") await pc.setRemoteDescription({ type: "answer", sdp: msg.sdp });
        }
      } catch { /* a failed peer must not break the game */ }
    }));
    if (uid < peer) {            // deterministic initiator
      const pc = mkPc(peer);
      await pc.setLocalDescription(await pc.createOffer()); await waitIce(pc);
      await send(peer, { kind: "offer", sdp: pc.localDescription.sdp });
    }
  }
  return {
    setMuted: (m) => stream.getAudioTracks().forEach((t) => { t.enabled = !m; }),
    stop: () => {
      unsubs.forEach((u) => u()); pcs.forEach((p) => p.close()); stream.getTracks().forEach((t) => t.stop()); root.remove();
      for (const peer of peers) remove(ref(db, `matches/${matchId}/voice/${peer}/${uid}`)).catch(() => {});
    },
  };
}
