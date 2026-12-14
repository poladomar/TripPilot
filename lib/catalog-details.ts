export type DestinationDetails = {
  currency: string;
  timeZone: string;
  type: string;
  interests: string[];
  season?: string;
  seasonSource?: string;
};

const city = (
  currency: string,
  timeZone: string,
  interests: string[],
  type = "City break",
): DestinationDetails => ({ currency, timeZone, interests, type });
const cherryBlossoms =
  "https://www.japan.travel/en/seasonal-topics/cherry-blossom/";
export const destinationDetails: Record<string, DestinationDetails> = {
  riga: city("EUR", "Europe/Riga", [
    "Historical landmarks",
    "Food",
    "Photography",
  ]),
  tallinn: city("EUR", "Europe/Tallinn", [
    "Historical landmarks",
    "Museums",
    "Photography",
  ]),
  vilnius: city("EUR", "Europe/Vilnius", [
    "Historical landmarks",
    "Museums",
    "Photography",
  ]),
  warsaw: city("PLN", "Europe/Warsaw", [
    "Museums",
    "Historical landmarks",
    "Nature",
  ]),
  prague: city("CZK", "Europe/Prague", [
    "Historical landmarks",
    "Food",
    "Photography",
  ]),
  budapest: city("HUF", "Europe/Budapest", [
    "Historical landmarks",
    "Nightlife",
    "Photography",
  ]),
  vienna: city("EUR", "Europe/Vienna", [
    "Museums",
    "Entertainment",
    "Historical landmarks",
  ]),
  berlin: city("EUR", "Europe/Berlin", [
    "Museums",
    "Nightlife",
    "Historical landmarks",
  ]),
  amsterdam: city("EUR", "Europe/Amsterdam", [
    "Museums",
    "Photography",
    "Nature",
  ]),
  paris: city("EUR", "Europe/Paris", ["Museums", "Shopping", "Food"]),
  london: city("GBP", "Europe/London", [
    "Museums",
    "Entertainment",
    "Shopping",
  ]),
  barcelona: city(
    "EUR",
    "Europe/Madrid",
    ["Beaches", "Historical landmarks", "Food"],
    "Coastal city",
  ),
  madrid: city("EUR", "Europe/Madrid", ["Museums", "Food", "Nightlife"]),
  rome: city("EUR", "Europe/Rome", ["Historical landmarks", "Museums", "Food"]),
  milan: city("EUR", "Europe/Rome", [
    "Shopping",
    "Museums",
    "Historical landmarks",
  ]),
  lisbon: city(
    "EUR",
    "Europe/Lisbon",
    ["Food", "Photography", "Historical landmarks"],
    "Coastal city",
  ),
  istanbul: city(
    "TRY",
    "Europe/Istanbul",
    ["Historical landmarks", "Food", "Shopping"],
    "Coastal city",
  ),
  baku: city(
    "AZN",
    "Asia/Baku",
    ["Historical landmarks", "Food", "Photography"],
    "Coastal city",
  ),
  dubai: city(
    "AED",
    "Asia/Dubai",
    ["Beaches", "Shopping", "Entertainment"],
    "Coastal city",
  ),
  tokyo: {
    ...city("JPY", "Asia/Tokyo", ["Food", "Shopping", "Entertainment"]),
    season: "Spring",
    seasonSource: cherryBlossoms,
  },
  "new-york": city("USD", "America/New_York", [
    "Museums",
    "Entertainment",
    "Shopping",
  ]),
  kyoto: {
    ...city("JPY", "Asia/Tokyo", [
      "Historical landmarks",
      "Nature",
      "Photography",
    ]),
    season: "Spring",
    seasonSource: cherryBlossoms,
  },
  "cape-town": city(
    "ZAR",
    "Africa/Johannesburg",
    ["Beaches", "Hiking", "Nature"],
    "Coastal city",
  ),
};
