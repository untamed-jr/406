/**
 * Serves the made-up calendar feed to the Worker during browser tests, so
 * /calendar/ is tested without reaching Google. Dates follow the real clock.
 */
import { createServer } from 'node:http';
import { buildFeed } from '../fixtures/calendar-feed.ts';

export const FEED_PORT = 4330;

createServer((request, response) => {
  if (request.url === '/basic.ics') {
    response.writeHead(200, { 'content-type': 'text/calendar; charset=utf-8' });
    response.end(buildFeed(new Date()));
    return;
  }
  response.writeHead(404).end();
}).listen(FEED_PORT, '127.0.0.1');
