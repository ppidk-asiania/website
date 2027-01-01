import { describe, expect, it } from "vitest";
import {
  applicantsCsv,
  attendanceCsv,
  peopleCsv,
  programsCsv,
  zoomCsv,
} from "../../apps/admin/src/components/exports-model";
import { esc } from "../../apps/admin/src/components/format";

describe("admin CSV exports (M8)", () => {
  it("programmes: one row per milestone, a programme without milestones keeps one row", () => {
    expect(
      programsCsv([
        {
          name: "Seminar",
          unitName: "Media",
          status: "running",
          progress: 50,
          health: "on_track",
          milestones: [
            { title: "Venue", dueOn: "2026-11-13", done: true },
            { title: "=Poster", dueOn: null, done: false },
          ],
        },
        {
          name: "Empty",
          unitName: "",
          status: "proposed",
          progress: 0,
          health: null,
          milestones: [],
        },
      ]),
    ).toEqual([
      [
        '"Programme"',
        '"Unit"',
        '"Status"',
        '"Progress %"',
        '"Health"',
        '"Milestone"',
        '"Due"',
        '"Done"',
      ],
      [
        '"Seminar"',
        '"Media"',
        '"Running"',
        '"50"',
        '"On track"',
        '"Venue"',
        '"2026-11-13"',
        '"yes"',
      ],
      ['"Seminar"', '"Media"', '"Running"', '"50"', '"On track"', '"\'=Poster"', '""', '"no"'],
      ['"Empty"', '""', '"Proposed"', '"0"', '""', '""', '""', '""'],
    ]);
  });

  it("zoom bookings, attendance, applicants and accounts", () => {
    expect(
      zoomCsv([
        {
          topic: "Rapat",
          startsAt: "2026-11-10T10:00:00.000Z",
          endsAt: "2026-11-10T11:00:00.000Z",
          timeZone: "Asia/Tokyo",
          status: "approved",
          requester: "Rina",
        },
      ])[1],
    ).toEqual([
      '"Rapat"',
      '"2026-11-10 10:00"',
      '"2026-11-10 11:00"',
      '"Asia/Tokyo"',
      '"approved"',
      '"Rina"',
    ]);
    expect(
      attendanceCsv([
        {
          name: "Rina",
          role: "chair",
          presentAt: "2026-11-10T10:01:00.000Z",
          method: "code",
          state: "present",
        },
        { name: "Budi", role: "member", presentAt: null, method: null, state: "no_news" },
        {
          name: "Sari",
          role: "member",
          presentAt: "2026-11-10T09:00:00.000Z",
          method: "manual",
          state: "sick",
        },
      ]).slice(1),
    ).toEqual([
      ['"Rina"', '"Chair"', '"present"', '"2026-11-10 10:01"', '"code"'],
      ['"Budi"', '"Participant"', '"no news"', '""', '""'],
      ['"Sari"', '"Participant"', '"sick"', '"2026-11-10 09:00"', '"manual"'],
    ]);
    expect(
      applicantsCsv([
        {
          name: "Ana",
          email: "ana@ppiasiania.example",
          statusLabel: "Interview",
          choices: [{ name: "Media" }, { name: "IT" }],
          submittedAt: "2026-11-01T02:00:00.000Z",
          offer: null,
          personality: { full: "ENFJ-A" },
        },
      ])[1],
    ).toEqual([
      '"Ana"',
      '"ana@ppiasiania.example"',
      '"Interview"',
      '"Media; IT"',
      '"2026-11-01 02:00"',
      '""',
      '"ENFJ-A"',
    ]);
    const roles = new Map([
      ["r1", "Admin"],
      ["r2", "Sekjen"],
    ]);
    expect(
      peopleCsv(
        [
          {
            name: "Ana",
            email: "ana@ppiasiania.example",
            status: "active",
            createdAt: "2026-01-01T00:00:00.000Z",
            lastSignInAt: null,
            roleId: "r1",
            orgRoleIds: ["r2", "gone"],
          },
        ],
        roles,
      )[1],
    ).toEqual([
      '"Ana"',
      '"ana@ppiasiania.example"',
      '"active"',
      '"2026-01-01 00:00"',
      '""',
      '"Admin"',
      '"Sekjen; gone"',
    ]);
  });
});

describe("CSV cells", () => {
  it("quotes, doubles inner quotes and never lets a cell run as a formula", () => {
    expect(esc('Say "hi"')).toBe('"Say ""hi"""');
    expect(esc("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
    for (const start of ["+", "-", "@", "\t", "\r"]) expect(esc(`${start}1`)).toBe(`"'${start}1"`);
    expect(esc("1-2")).toBe('"1-2"');
  });
});
