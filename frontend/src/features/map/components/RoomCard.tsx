import { isOnPlatform, type Room } from "../types";

interface Props {
  room: Room;
  buildingName?: string;
  /** Free in the chosen time window. */
  available: boolean;
  saved: boolean;
  onToggleSave: (roomId: string) => void;
}

export function RoomCard({ room, buildingName, available, saved, onToggleSave }: Props) {
  const headingId = `room-${room.id}-name`;
  return (
    <article className="bab-room" aria-labelledby={headingId}>
      <h3 id={headingId} className="bab-room__name">
        {room.name}
      </h3>
      {buildingName && <p>{buildingName}</p>}
      <p>
        {room.capacity === null ? "Capacity unknown" : `Capacity ${room.capacity}`}
        {room.accessible ? " · Accessible" : ""}
      </p>
      <p>Equipment: {room.equipment.length > 0 ? room.equipment.join(", ") : "not listed"}</p>
      <p>{room.approval_policy === "auto_approve" ? "Booking is approved automatically" : "Booking needs approval"}</p>
      <p className={available ? "bab-ok" : "bab-busy"}>
        <span aria-hidden="true">{available ? "✓ " : "✕ "}</span>
        {available ? "Available in your window" : "Busy in your window"}
      </p>
      {!isOnPlatform(room) && <p className="bab-badge">Not yet on B@B</p>}
      {saved && <p className="bab-badge bab-badge--saved">Saved</p>}
      <button
      type="button"
      className="bab-btn"
     aria-pressed={saved}
     aria-label={`${saved ? "Unsave" : "Save"} room: ${room.name}`}
     onClick={() => onToggleSave(room.id)}
      >
  <span aria-hidden="true">{saved ? "★ " : "☆ "}</span>
  {saved ? "Unsave room" : "Save room"}
</button>
    </article>
  );
}
