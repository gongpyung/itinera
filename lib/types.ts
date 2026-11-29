export const THEME_IDS = [
  "airbnb",
  "harbour",
  "sakura",
  "ocean",
  "forest",
  "sunset",
  "monochrome",
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const TRAVEL_MODES = ["walking", "transit", "driving"] as const;

export type TravelMode = (typeof TRAVEL_MODES)[number];

export type Stop = {
  id: string;
  time: string;
  name: string;
  category: string;
  query: string;
  lat?: number;
  lng?: number;
  note: string;
  tags: string[];
  booked?: boolean;
  free?: boolean;
};

export type Day = {
  id: string;
  date: string;
  title: string;
  summary: string;
  travelMode: TravelMode;
  stops: Stop[];
};

export type Hotel = {
  name: string;
  displayName: string;
  query: string;
  lat?: number;
  lng?: number;
  address?: string;
  note?: string;
};

export type TripData = {
  eyebrow: string;
  startDate?: string;
  endDate?: string;
  heroImage: string;
  hotel: Hotel;
  days: Day[];
};

export type Trip = TripData & {
  id: string;
  title: string;
  destination: string;
  theme: ThemeId;
  visited: string[];
  version: number;
  createdAt: string;
  updatedAt: string;
};

export type StopPatch = Partial<Omit<Stop, "id">>;
export type DayPatch = Partial<Omit<Day, "id" | "stops">>;
export type HotelPatch = Partial<Hotel>;
export type TripMetaPatch = Partial<
  Pick<Trip, "title" | "destination" | "eyebrow" | "heroImage" | "startDate" | "endDate">
>;

export type Op =
  | { op: "add_stop"; dayId: string; stop: Stop; index?: number }
  | { op: "update_stop"; dayId: string; stopId: string; patch: StopPatch }
  | { op: "delete_stop"; dayId: string; stopId: string }
  | { op: "move_stop"; dayId: string; stopId: string; toIndex: number }
  | { op: "add_day"; day: Day; index?: number }
  | { op: "update_day"; dayId: string; patch: DayPatch }
  | { op: "delete_day"; dayId: string }
  | { op: "set_travel_mode"; dayId: string; travelMode: TravelMode }
  | { op: "set_theme"; theme: ThemeId }
  | { op: "set_hotel"; patch: HotelPatch }
  | { op: "set_trip"; patch: TripMetaPatch };

export type AgentStep = {
  id: string;
  tool:
    | "analyze"
    | "google_search"
    | "search_naver"
    | "lookup_place"
    | "ask_user_clarification"
    | "propose_itinerary_patch";
  label: string;
  queries?: string[];
  detail?: string;
  status: "running" | "done" | "skipped";
};

export type SourceRef = {
  provider: "naver" | "google" | "places";
  title: string;
  url: string;
  snippet?: string;
};

export type PlaceCard = {
  placeId?: string;
  name: string;
  address?: string;
  rating?: number;
  userRatingCount?: number;
  hours?: string[];
  lat?: number;
  lng?: number;
  googleMapsUri?: string;
  businessStatus?: string;
};

export type ClarificationRequest = {
  question: string;
  context?: string;
  options: string[];
  allowFreeText: boolean;
};

export type PatchProposal = {
  id: string;
  summary: string;
  ops: Op[];
  status: "pending" | "applied" | "dismissed";
};

export type ChatRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: ChatRole;
  content: string;
  steps?: AgentStep[];
  sources?: SourceRef[];
  places?: PlaceCard[];
  clarification?: ClarificationRequest;
  proposal?: PatchProposal;
  warnings?: string[];
  createdAt: string;
};
