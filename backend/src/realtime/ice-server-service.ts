import { createHmac } from "node:crypto";
import "temporal-polyfill/global";
import {
  realtimeBookingService,
  type RealtimeBookingService,
} from "./booking-service";
import type { RealtimeParticipant } from "./signaling";

const STUN_URL = "stun:stun.l.google.com:19302";

export type CallIceServer = {
  credential?: string;
  urls: string | string[];
  username?: string;
};

export class TurnConfigurationError extends Error {}

type TurnConfiguration = {
  credential: string | undefined;
  secret: string | undefined;
  stunUrls: string | undefined;
  urls: string | undefined;
  username: string | undefined;
};

export interface IceServerService {
  getIceServers(input: {
    bookingId: string;
    participant: RealtimeParticipant;
    subjectId: string;
    now?: Temporal.Instant;
  }): Promise<CallIceServer[]>;
}

export function parseTurnUrls(value: string | undefined) {
  const urls = value?.split(",").map((url) => url.trim()).filter(Boolean) ?? [];
  if (!urls.length || urls.some((url) => !/^turns?:/u.test(url))) {
    throw new TurnConfigurationError("TURN is not configured.");
  }
  return urls;
}

export function parseStunUrls(value: string | undefined) {
  const urls = value?.split(",").map((url) => url.trim()).filter(Boolean)
    ?? [STUN_URL];
  if (!urls.length || urls.some((url) => !/^stuns?:/u.test(url))) {
    throw new TurnConfigurationError("STUN is not configured.");
  }
  return urls;
}

export function createTurnCredentials(
  bookingId: string,
  expiresAt: Temporal.Instant,
  secret: string | undefined,
) {
  if (!secret?.trim()) throw new TurnConfigurationError("TURN is not configured.");
  const expiry = Math.floor(expiresAt.epochMilliseconds / 1_000);
  const username = `${expiry}:${bookingId}`;
  const credential = createHmac("sha1", secret).update(username).digest("base64");
  return { credential, username };
}

export function resolveTurnCredentials(
  bookingId: string,
  expiresAt: Temporal.Instant,
  configuration: TurnConfiguration,
) {
  const username = configuration.username?.trim();
  const credential = configuration.credential?.trim();
  if (username || credential) {
    if (!username || !credential) throw new TurnConfigurationError("TURN is not configured.");
    return { username, credential };
  }
  return createTurnCredentials(bookingId, expiresAt, configuration.secret);
}

export class DefaultIceServerService implements IceServerService {
  constructor(
    private readonly bookings: Pick<RealtimeBookingService, "authorizeBooking">,
    private readonly configuration: () => TurnConfiguration = () => ({
      credential: process.env.TURN_CREDENTIAL,
      secret: process.env.TURN_SECRET,
      stunUrls: process.env.STUN_URLS,
      urls: process.env.TURN_URLS,
      username: process.env.TURN_USERNAME,
    }),
  ) {}

  async getIceServers(input: {
    bookingId: string;
    participant: RealtimeParticipant;
    subjectId: string;
    now?: Temporal.Instant;
  }) {
    const booking = await this.bookings.authorizeBooking(input);
    const configuration = this.configuration();
    const urls = parseTurnUrls(configuration.urls);
    const credentials = resolveTurnCredentials(
      booking.id,
      booking.endsAt,
      configuration,
    );
    return [
      { urls: parseStunUrls(configuration.stunUrls) },
      { urls, ...credentials },
    ];
  }
}

export const iceServerService = new DefaultIceServerService(realtimeBookingService);
