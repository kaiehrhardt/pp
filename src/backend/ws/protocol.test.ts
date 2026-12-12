import { describe, expect, test } from "bun:test";
import type { Room } from "../domain/types";
import { toRoomStateDTO } from "./protocol";

function roomWith(participant: Partial<Room["participants"] extends Map<string, infer P> ? P : never>): Room {
  // Minimal Room shape — toRoomStateDTO only reads phase/participants/hostId and the pure domain helpers.
  const p = {
    id: "p1",
    token: "t",
    name: "Ada",
    color: "red",
    isSpectator: false,
    vote: null,
    guess: null,
    connected: true,
    trophyCount: 0,
    avatar: "🙂",
    ...participant,
  } as Room["participants"] extends Map<string, infer P> ? P : never;
  return {
    id: "r1",
    hostId: "p1",
    phase: "voting",
    emptySince: null,
    pendingHostId: null,
    participants: new Map([[p.id, p]]),
    chatMessages: [],
    duels: new Map(),
  } as unknown as Room;
}

describe("toRoomStateDTO voteRandom", () => {
  test("hides a random flag (and the vote) from other viewers before reveal", () => {
    const room = roomWith({ vote: 8, voteRandom: true });
    const dto = toRoomStateDTO(room, null, "someone-else", null);
    expect(dto.participants[0]!.vote).toBeNull();
    expect(dto.participants[0]!.voteRandom).toBeFalsy();
  });

  test("exposes the random flag to the voter themself before reveal", () => {
    const room = roomWith({ vote: 8, voteRandom: true });
    const dto = toRoomStateDTO(room, null, "p1", null);
    expect(dto.participants[0]!.vote).toBe(8);
    expect(dto.participants[0]!.voteRandom).toBe(true);
  });

  test("exposes the random flag to everyone once revealed", () => {
    const room = { ...roomWith({ vote: 8, voteRandom: true }), phase: "revealed" } as Room;
    const dto = toRoomStateDTO(room, null, "someone-else", null);
    expect(dto.participants[0]!.vote).toBe(8);
    expect(dto.participants[0]!.voteRandom).toBe(true);
  });

  test("a normal vote carries no random flag", () => {
    const room = { ...roomWith({ vote: 5 }), phase: "revealed" } as Room;
    const dto = toRoomStateDTO(room, null, "someone-else", null);
    expect(dto.participants[0]!.voteRandom ?? false).toBe(false);
  });
});
