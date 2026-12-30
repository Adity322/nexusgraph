// One local sample for the 3D view, search, study cards and feature examples.
export const sampleNotes = [
  {
    label: "Computer Networks",
    parent: -1,
    page: 1,
    excerpt: "A network carries data between devices.",
    after: " Here we follow the first three layers of the OSI model, from physical signals to packet routing.",
    related: 1,
    question: "Which three layers does this example cover?",
    answer: "Physical, data link and network.",
    keywords: "osi communication protocols",
  },
  {
    label: "Physical Layer",
    parent: 0,
    page: 2,
    excerpt: "The physical layer sends bits as signals.",
    after:
      " Copper cables carry electrical changes, optical fibers carry light and wireless links use radio waves.",
    related: 2,
    question: "What does the physical layer transmit?",
    answer: "Signals that represent bits.",
    keywords: "hardware layer 1 link bandwidth",
  },
  {
    label: "Transmission Media",
    parent: 1,
    page: 2,
    excerpt: "A medium is the path a signal follows.",
    after: " Twisted-pair cables guide electrical signals. Fiber guides light. Radio waves travel through space.",
    related: 3,
    question: "Which medium guides pulses of light?",
    answer: "Optical fiber.",
    keywords: "wifi cable wireless copper attenuation",
  },
  {
    label: "Multiplexing",
    parent: 1,
    page: 3,
    excerpt: "Multiplexing lets several signals share a link.",
    after: " A system can divide the link by time slot, frequency band or wavelength.",
    related: 2,
    question: "How can different streams share a link in time?",
    answer: "Each stream gets a time slot.",
    keywords: "sharing one cable fdm tdm wdm channels capacity",
  },
  {
    label: "Signal Encoding",
    parent: 1,
    page: 3,
    excerpt: "Encoding maps bits to a pattern of signals.",
    after:
      " Manchester encoding includes a transition in the middle of each bit period to help the receiver recover timing.",
    related: 1,
    question: "What helps a Manchester receiver recover timing?",
    answer: "A transition in the middle of every bit period.",
    keywords: "clock waveform nrz modulation",
  },
  {
    label: "Data Link Layer",
    parent: 0,
    page: 4,
    excerpt: "The data link layer transfers frames across a single link.",
    after: " It defines frame boundaries and how devices on the link use addresses and detect errors.",
    related: 6,
    question: "How far does a frame travel on this layer?",
    answer: "One link at a time.",
    keywords: "mac ethernet switch layer 2 hop",
  },
  {
    label: "Framing",
    parent: 5,
    page: 4,
    excerpt: "Framing marks where a message starts and ends.",
    after:
      " A receiver can recognize a special flag pattern. Bit stuffing keeps a matching pattern in the payload from looking like a flag.",
    related: 7,
    question: "Why is bit stuffing used with flags?",
    answer: "It prevents data from being mistaken for a frame boundary.",
    keywords: "delimiters bit stuffing byte header",
  },
  {
    label: "Error Control",
    parent: 5,
    page: 5,
    excerpt: "A CRC helps a receiver detect damaged frames.",
    after:
      " Protocols with automatic repeat requests can then recover lost or corrupted data through retransmission.",
    related: 8,
    question: "What can a receiver check to detect corruption?",
    answer: "It can compare the calculated CRC with the one sent in the frame.",
    keywords: "arq noise checksums corruption retransmission hamming",
  },
  {
    label: "Flow Control",
    parent: 5,
    page: 5,
    excerpt: "Flow control keeps a sender from overwhelming a receiver.",
    after: " A sliding window limits the number of frames that can be sent before an acknowledgment arrives.",
    related: 12,
    question: "What does the sending window limit?",
    answer: "The amount of unacknowledged data in flight.",
    keywords: "prevent sender overflow buffer speed pacing sliding window rate",
  },
  {
    label: "Network Layer",
    parent: 0,
    page: 6,
    excerpt: "The network layer moves packets across different networks.",
    after: " Routers inspect destination addresses and use forwarding tables to choose the next hop.",
    related: 10,
    question: "Which device forwards packets between networks?",
    answer: "A router.",
    keywords: "layer 3 internetwork forwarding datagram",
  },
  {
    label: "Routing",
    parent: 9,
    page: 6,
    excerpt: "Routing selects paths for packets.",
    after: " A router uses the resulting forwarding table to determine which link leads toward the destination.",
    related: 11,
    question: "How is the next link chosen?",
    answer: "The router looks up the destination in its forwarding table.",
    keywords: "path selection dijkstra bgp packet routing",
  },
  {
    label: "IP Addressing",
    parent: 9,
    page: 7,
    excerpt: "An IP address identifies an interface on a network.",
    after: " With CIDR, the prefix length tells a router how many leading bits identify the network.",
    related: 10,
    question: "What does a prefix length specify?",
    answer: "The number of leading bits in the network prefix.",
    keywords: "subnet ipv4 ipv6 prefix mask nat cidr",
  },
  {
    label: "Congestion Control",
    parent: 9,
    page: 7,
    excerpt: "Congestion occurs when traffic exceeds available capacity.",
    after:
      " Growing queues at a router can increase delay and cause packet loss. A sender may reduce its rate in response.",
    related: 8,
    question: "What is the difference between congestion and flow control?",
    answer: "Congestion control responds to network capacity. Flow control protects the receiver.",
    keywords: "traffic queue bottleneck ecn",
  },
];

export const layers = sampleNotes.flatMap((n, i) => (n.parent === 0 ? [i] : []));
export const layerOf = (i: number) => (sampleNotes[i].parent > 0 ? sampleNotes[i].parent : i);
export const childrenOf = (i: number) => sampleNotes.flatMap((n, index) => (n.parent === i ? [index] : []));
export const layerColors = ["var(--blue)", "var(--violet)", "var(--gold)"];

export function searchNotes(value: string) {
  const words = value
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(
      (word) => !["the", "how", "a", "do", "to", "can", "what", "is", "and", "in", "it", "one"].includes(word),
    );
  return sampleNotes
    .map((note, i) => {
      const label = note.label.toLowerCase();
      const body = (note.excerpt + " " + note.after).toLowerCase();
      const score = words.reduce(
        (sum, w) =>
          sum + (!w ? 0 : label.includes(w) ? 5 : note.keywords.includes(w) ? 3 : body.includes(w) ? 1 : 0),
        0,
      );
      return { score, i };
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((m) => m.i);
}
