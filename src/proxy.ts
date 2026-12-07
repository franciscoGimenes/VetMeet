import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_HOMOLOG, ROTA_ACESSO, iguais, senhaHomologacao, tokenAcesso } from "@/lib/homologacao";

// Rotas em que a sessão do Supabase é renovada (ver comentário em `proxy`).
const ROTAS_SESSAO = /^\/(admin|auth|conta|entrar|rede|vet)(\/|$)|^\/sou-veterinario$/;

// 1. Homologação com senha: sem o cookie de acesso, tudo vai para a tela de senha.
// 2. Renova a sessão do Supabase nas rotas logadas (o refresh token precisa ser
// regravado no cookie a cada renovação; na Rede e no perfil, para saber quem
// curte e comenta) e manda quem não está logado para o login.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const senha = senhaHomologacao();
  if (senha && pathname !== ROTA_ACESSO && pathname !== "/robots.txt") {
    const cookie = request.cookies.get(COOKIE_HOMOLOG)?.value ?? "";
    if (!iguais(cookie, await tokenAcesso(senha))) {
      const acesso = request.nextUrl.clone();
      acesso.pathname = ROTA_ACESSO;
      acesso.search = "";
      acesso.searchParams.set("next", pathname + request.nextUrl.search);
      return NextResponse.redirect(acesso);
    }
  }

  if (!ROTAS_SESSAO.test(pathname)) return NextResponse.next();

  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookies) {
          cookies.forEach(({ name, value }) => request.cookies.set(name, value));
          resposta = NextResponse.next({ request });
          cookies.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (pathname.startsWith("/admin") && pathname !== "/admin/login" && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/admin/login";
    login.search = "";
    return NextResponse.redirect(login);
  }

  if (pathname.startsWith("/conta") && !user) {
    const login = request.nextUrl.clone();
    login.pathname = "/entrar";
    login.search = "";
    return NextResponse.redirect(login);
  }

  return resposta;
}

// Todas as páginas (a senha da homologação precisa cobrir o site inteiro), menos
// arquivos estáticos e imagens. Em produção, fora de ROTAS_SESSAO o proxy só passa.
export const config = {
  matcher: ["/((?!_next/static|_next/image|.*\\.[a-z0-9]+$).*)"],
};
