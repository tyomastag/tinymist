import { handleLogin } from "./login.mjs";

Deno.serve((request: Request) => handleLogin(request, (name: string) => Deno.env.get(name)));
