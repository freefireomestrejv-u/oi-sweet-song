import { useNavigate } from "react-router-dom";
import { CheckCircle2, Mail } from "lucide-react";

export default function PagamentoSucesso() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center px-6">
      <div className="text-center max-w-md">
        <div className="w-20 h-20 rounded-full bg-orange-500/10 border border-orange-500/20 flex items-center justify-center mx-auto mb-8">
          <CheckCircle2 className="h-10 w-10 text-orange-400" />
        </div>
        <h1 className="text-3xl font-black text-white tracking-tight mb-4">
          Pagamento Confirmado!
        </h1>
        <p className="text-zinc-400 text-sm leading-relaxed mb-6">
          Seu plano foi ativado com sucesso. Enviamos um e-mail com um link para você <strong className="text-white">definir sua senha</strong> e acessar o sistema.
        </p>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 mb-10">
          <Mail className="h-8 w-8 text-orange-400 mx-auto mb-3" />
          <p className="text-xs text-zinc-400 leading-relaxed">
            Verifique sua caixa de entrada (e o spam). O link expira em 24 horas.
          </p>
        </div>
        <p className="text-zinc-600 text-xs">
          Já definiu sua senha?{" "}
          <button onClick={() => navigate("/login")} className="text-orange-400 underline font-bold">
            Fazer login
          </button>
        </p>
      </div>
    </div>
  );
}
