import { FlaskConical } from "lucide-react";
import { Icon } from "@/components/ui";
import { HOMOLOGACAO } from "@/lib/site";

// Faixa fixa no topo da homologação: deixa claro que nada ali é real, para
// ninguém confundir com o site de produção nem usar dados de verdade.
export function FaixaHomologacao() {
  if (!HOMOLOGACAO) return null;
  return (
    <div role="note" className="bg-caramel-200 text-text">
      <p className="mx-auto flex max-w-6xl items-center justify-center gap-2 px-4 py-2 text-center text-small sm:px-6">
        <Icon icon={FlaskConical} size="sm" />
        <span>
          <span className="font-semibold">Ambiente de testes.</span> Os dados daqui não são reais e podem ser
          apagados.
        </span>
      </p>
    </div>
  );
}
