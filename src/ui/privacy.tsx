import { Sheet } from "./sheet.tsx";

export function Privacy({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="Privacy" onClose={onClose}>
      <p>
        There are no accounts. Your answers are only used to write your report. Each report gets its own unlisted link, and anyone with the link can read it.
        You can delete it whenever you like.
      </p>
      <p>To stop abuse, the board counts how many reports each connection files per day. It keeps a one-way hash, never the address.</p>
    </Sheet>
  );
}
