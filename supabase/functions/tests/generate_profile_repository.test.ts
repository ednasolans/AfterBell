import { assertEquals } from "jsr:@std/assert@1";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { SupabaseProfileRepository } from "../generate-profile/repository.ts";

type Call = { table: string; method: string; args: unknown[] };

// Fake Supabase client: every query method is recorded and returns the same
// builder; awaiting it (or maybeSingle) returns the rows of that table.
function fakeClient(rows: Record<string, unknown>) {
  const calls: Call[] = [];
  const client = {
    from(table: string) {
      const result = { data: rows[table] ?? null, error: null };
      const builder: Record<string, unknown> = {
        then: (resolve: (value: unknown) => unknown) => resolve(result),
        maybeSingle: () => Promise.resolve(result),
      };
      for (const method of ["select", "eq", "in", "gte", "order", "limit"]) {
        builder[method] = (...args: unknown[]) => {
          calls.push({ table, method, args });
          return builder;
        };
      }
      return builder;
    },
  };
  return { client: client as unknown as SupabaseClient, calls };
}

const SHEET_ROW = {
  name: "Club Esportiu Lleida",
  provider_type: "club",
  activity_types: ["sports"],
  facilities: [],
  description: null,
  addresses: { city: "Lleida" },
};

Deno.test("getSheet asks for temporary activities and events (#193)", async () => {
  const event = { title: "Christmas tournament", start_date: "2026-12-20", end_date: "2026-12-20" };
  const { client, calls } = fakeClient({ technical_sheets: SHEET_ROW, activities: [event] });

  const sheet = await new SupabaseProfileRepository(client, "token").getSheet("provider-1");

  const typeFilter = calls.find((c) => c.table === "activities" && c.method === "in");
  assertEquals(typeFilter?.args, ["type", ["temporary", "event"]]);
  assertEquals(sheet?.temporary_activities, [event]);
});
