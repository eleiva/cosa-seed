import { afterAll, expect, test } from "bun:test";
import { serve } from "./server";

const servers: ReturnType<typeof serve>[] = [];
afterAll(() => servers.forEach((s) => s.stop(true)));

test("si el puerto preferido está ocupado usa el siguiente libre", () => {
  const first = serve(4310);
  const second = serve(first.port);
  servers.push(first, second);
  expect(second.port).toBeGreaterThan(first.port!);
});

test("sirve la página y responde 404 a lo que no existe", async () => {
  const server = serve(4330);
  servers.push(server);
  const page = await fetch(`http://localhost:${server.port}/`);
  expect(page.status).toBe(200);
  expect(await page.text()).toContain("<title>COSA explicada</title>");
  expect((await fetch(`http://localhost:${server.port}/no-existe`)).status).toBe(404);
  expect((await fetch(`http://localhost:${server.port}/../server.ts`)).status).toBe(404);
});
