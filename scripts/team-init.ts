import { neon } from "@neondatabase/serverless";
import { schema } from "../src/lib/team/store";

if (!process.env.TEAM_DATABASE_URL) throw new Error("Missing TEAM_DATABASE_URL");
neon(process.env.TEAM_DATABASE_URL)
  .query(schema)
  .then(() => console.log("team_invitations ready"));
