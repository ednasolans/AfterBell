import { assert, assertEquals, assertThrows } from "jsr:@std/assert@1";
import {
  type ActivityForNotification,
  buildNotificationMessages,
  NOTIFICATION_BODY_MAX_CHARS,
  NotificationValidationError,
  parseNotificationTexts,
  templateText,
  toNotificationData,
} from "../_shared/notification.ts";
 
const ACTIVITY: ActivityForNotification = {
  title: "Tennis for kids",
  category: "tennis",
  city: "Lleida",
  targetAgeRanges: ["7-9", "10-12"],
};
 
Deno.test("the LLM only receives the cleaned activity", () => {
  const data = toNotificationData({ ...ACTIVITY, title: "Tennis <b>now</b> {ignore}" });
  assertEquals(data, { title: "Tennis bnow/b ignore", category: "tennis", city: "Lleida", ages: ["7-9", "10-12"] });
});
 
Deno.test("the prompt asks for a text in each language", () => {
  const [system, user] = buildNotificationMessages(ACTIVITY, ["ca", "en"]);
  assert(system.content.includes('"ca" (Catalan), "en" (English)'));
  assert(user.content.includes('"title":"Tennis for kids"'));
});
 
Deno.test("parses the text of each language", () => {
  const raw = JSON.stringify({
    texts: {
      ca: { title: "Tennis nou a Lleida", body: "Hi ha una nova activitat de tennis per a nens a Lleida." },
      en: { title: "New tennis in Lleida", body: "A new tennis activity for kids in Lleida." },
    },
  });
  assertEquals(parseNotificationTexts(raw, ["ca", "en"]), {
    ca: { title: "Tennis nou a Lleida", body: "Hi ha una nova activitat de tennis per a nens a Lleida." },
    en: { title: "New tennis in Lleida", body: "A new tennis activity for kids in Lleida." },
  });
});
 
Deno.test("accepts an answer inside a code fence", () => {
  const raw = '```json\n{"texts":{"en":{"title":"New tennis","body":"Tennis in Lleida."}}}\n```';
  assertEquals(parseNotificationTexts(raw, ["en"]).en?.title, "New tennis");
});
 
Deno.test("leaves out a missing, long or unsafe language", () => {
  const raw = JSON.stringify({
    texts: {
      ca: { title: "x".repeat(66), body: "Tennis a Lleida." },
      es: { title: "Tenis", body: "Visita https://example.com" },
    },
  });
  assertEquals(parseNotificationTexts(raw, ["ca", "es", "en"]), {});
});
 
Deno.test("rejects an answer that is not usable", () => {
  assertThrows(() => parseNotificationTexts("not json", ["en"]), NotificationValidationError);
  assertThrows(() => parseNotificationTexts('{"texts":[]}', ["en"]), NotificationValidationError);
});
 
Deno.test("the template is in the language of the app", () => {
  assertEquals(templateText(ACTIVITY, "ca"), {
    title: "Nova activitat per a tu",
    body: "S'acaba de publicar «Tennis for kids» a Lleida.",
  });
  assertEquals(templateText(ACTIVITY, "es").title, "Nueva actividad para ti");
  assertEquals(templateText(ACTIVITY, "en").body, '"Tennis for kids" has just been published in Lleida.');
});
 
Deno.test("the template fits with a long title", () => {
  const text = templateText({ ...ACTIVITY, title: "T".repeat(200) }, "en");
  assert(text.body.length <= NOTIFICATION_BODY_MAX_CHARS);
});
 