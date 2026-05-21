const BOT_USER_AGENTS = [
  "whatsapp",
  "facebookexternalhit",
  "facebookcatalog",
  "twitterbot",
  "telegrambot",
  "linkedinbot",
  "slackbot",
  "discordbot",
  "googlebot",
  "bingbot",
  "yandexbot",
];

export const config = {
  matcher: ["/cardapio-digital/:slug*"],
};

export default function middleware(req: Request) {
  const ua = (req.headers.get("user-agent") || "").toLowerCase();
  const isBot = BOT_USER_AGENTS.some((bot) => ua.includes(bot));

  if (!isBot) {
    return;
  }

  const url = new URL(req.url);
  const pathname = url.pathname;
  const produto = url.searchParams.get("produto");

  const apiUrl = new URL("/api/og-cardapio", req.url);
  apiUrl.searchParams.set("path", pathname);
  if (produto) apiUrl.searchParams.set("produto", produto);

  return fetch(apiUrl);
}
