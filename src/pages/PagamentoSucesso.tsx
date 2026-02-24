import { useNavigate } from "react-router-dom";
import { CheckCircle2, ArrowRight } from "lucide-react";

export default function PagamentoSucesso() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 rounded-full bg-[#a3e635]/10 border border-[#a3e635]/20 flex items-center justify-center mx-auto mb-8">
          <CheckCircle2 className="h-10 w-10 text-[#a3e635]" />
        </div>
        <h1 className="text-3xl font-black text-white tracking-tight mb-4">
          Pagamento Confirmado!
        </h1>
        <p className="text-zinc-400 text-sm leading-relaxed mb-10">
          Seu plano foi ativado com sucesso. Agora você tem acesso a todas as funcionalidades do seu plano. Bora começar?
        </p>
        <button
          onClick={() => navigate("/cadastro")}
          className="inline-flex items-center justify-center gap-2 h-14 px-10 rounded-full bg-[#a3e635] text-black font-black text-sm hover:bg-[#b4f34d] transition-all shadow-[0_0_40px_rgba(163,230,53,0.3)]"
        >
          Criar Minha Conta
          <ArrowRight className="h-5 w-5" />
        </button>
        <p className="text-zinc-600 text-xs mt-6">
          Já tem conta?{" "}
          <button onClick={() => navigate("/login")} className="text-[#a3e635] underline">
            Entrar
          </button>
        </p>
      </div>
    </div>
  );
}
