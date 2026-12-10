# Adding a public event

Until the dashboard arrives in version 0.2, each public event is a Markdown file in `src/content/events/`. Its flyer goes in `src/content/flyers/`. The event is listed on `/events/` until it ends, and then drops off by itself.

Only events that are open to the public belong here. Members-only events never go on the public site.

## Example

`src/content/events/2027-01-example-event.md`:

```markdown
---
title: Example event
start: 2027-01-16T18:00:00-08:00
end: 2027-01-16T21:00:00-08:00
price: $20 a person, cash or check at the door
summary: One or two sentences that say what the event is and who it is for.
flyer:
  src: ../flyers/2027-01-example-event.jpg
  alt: Flyer for the example event, January 16, 2027, 6 PM, at the lodge.
---

Any further details, in plain sentences. Everything the flyer says must also be written here or in the fields above, because some visitors can't read text in an image.
```

## The fields

| Field      | Required | Notes                                                                              |
| ---------- | -------- | ---------------------------------------------------------------------------------- |
| `title`    | Yes      | The event's name.                                                                  |
| `start`    | Yes      | Date and time with the offset: `-08:00` in winter (PST), `-07:00` in summer (PDT). |
| `end`      | No       | Same format. Without it, the event is treated as over three hours after it starts. |
| `location` | No       | Leave it out when the event is at the lodge.                                       |
| `price`    | No       | The full price, paid at the door by cash or check. Leave it out for a free event.  |
| `summary`  | Yes      | One or two sentences, 10 to 200 characters.                                        |
| `flyer`    | No       | `src` is the image's path, and `alt` describes it in at least 10 characters.       |

## Flyers

- Use the lodge's own flyers. Canva's templates and graphics are licensed for promotions like these. Don't use photos or logos copied from other websites.
- Don't put children's names on a flyer, and only show people in photos who agreed to it.
- JPG or PNG, at least 1000 pixels wide. The site resizes and compresses it when it builds.
