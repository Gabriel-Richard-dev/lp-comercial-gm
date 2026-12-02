import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { createMapScene } from "./map/createScene";
import { MAP_BOXES } from "./map/layout";
import "./map/map.css";
import "./pitch.css";
import { Icon, Logo, Wordmark } from "./ui";
import { BOXES, BRAND, HERO, MAP, PHOTOS, PILLARS, PRIZE, SEG_FILTERS, STATS, STEPS } from "./data";

/* ─────────────────────────────────────────────────────────────────────────────
   /pitch — apresentação de palco.

   Uma cena 3D só (a mesma maquete do totem) fica fixa atrás dos slides e muda
   de lugar, de câmera e de filtro a cada quadro. Recriar a cena por slide
   custaria um segundo de tela branca a cada troca.

   Navegação: → / espaço avançam, ← volta, F tela cheia, Home/End. O quadro
   atual vai para o hash, então recarregar a página não volta para a capa.
   ───────────────────────────────────────────────────────────────────────────── */

const box = (n) => BOXES[n - 1];
const CALCADOS = BOXES.filter((b) => b.seg === "Calçados").length;
const B12 = box(12);
const B43 = box(43);

// Câmeras da 3D, [posição] e [alvo].
const CAM = {
  capa: [[-28, 21, 31], [0, 0, 0]],
  lado: [[-27, 19, 27], [0, 1, 0]],
  geral: [[0, 47, 25], [0, 0, -1]],
  abertura: [[6, 78, 74], [0, 0, 0]],
};

// Persona: o Box 43 visto mais de cima, para as colunas do corredor não
// taparem o box e os vizinhos de calçados aparecerem acesos em volta.
const camDeCima = (n) => {
  const { x, z } = MAP_BOXES[n - 1].position;
  return [[x + 2, 30, z + 13], [x, 0, z - 1]];
};

// Enquadramento de um box no pitch: mais aberto e de lado que o do totem, para
// a plateia ver o box e a vizinhança, sem coluna na frente.
const enquadrar = (n) => {
  const { x, z } = MAP_BOXES[n - 1].position;
  return [[x - 6, 15, z + 15], [x, 0.5, z]];
};

/* ---------- a conversa ---------- */
const CHAT = [
  {
    passo: 0,
    de: "simove",
    texto: (
      <>
        Bom dia, Maria! Hoje no <b>Box {B12.n} · {B12.name}</b>: chapéu de palha de <s>R$ 39,90</s> por{" "}
        <b>R$ 24,90</b>.
      </>
    ),
  },
  {
    passo: 0,
    de: "simove",
    texto: (
      <>
        Cupom <b>LARISSA10</b> vale 10% até sexta.
      </>
    ),
  },
  { passo: 1, de: "maria", texto: "tem sandália 37?" },
  {
    passo: 1,
    de: "simove",
    texto: `Perguntei aos ${CALCADOS} boxes de calçados do Centro. Quem responder primeiro fica com a venda.`,
  },
  {
    passo: 2,
    de: "loja",
    nome: `Box ${B43.n} · ${B43.name}`,
    texto: "Tenho sim! Rasteirinha 37 por R$ 39,90. Separo pra você?",
  },
  { passo: 2, de: "simove", mapa: true },
  { passo: 3, de: "maria", texto: "quero! passo aí depois do almoço" },
  {
    passo: 3,
    de: "simove",
    texto: `Pague no Pix com o código do Box ${B43.n} e mande o comprovante aqui.`,
  },
  { passo: 4, de: "maria", anexo: "comprovante-pix.pdf" },
  { passo: 4, de: "simove", pontos: true },
];

const PASSOS_CHAT = [
  { t: "A oferta chega", d: `O Box ${B12.n} publicou a oferta do dia e ela chega no WhatsApp de quem se cadastrou.` },
  { t: "A pergunta vira busca", d: `"Sandália 37" vai para os ${CALCADOS} boxes de calçados ao mesmo tempo.` },
  { t: "Quem responde vende", d: `O Box ${B43.n} respondeu primeiro. A cliente já sabe onde ele fica.` },
  { t: "Pix no código do box", d: "O pagamento cai direto no permissionário. Sem maquininha nova." },
  { t: "A compra vira ponto", d: "O comprovante vira ponto no CPF e número na Compra Premiada." },
];

/* ---------- os slides ----------
   `tempo` é quanto o slide dura em segundos, no modo automático e na meta do
   cronômetro. Somados dão os 5 minutos do pitch. */
const SLIDES = [
  { id: "capa", tempo: 12, palco: { layout: "capa", giro: true, cam: CAM.capa } },
  { id: "empresa", tempo: 28, palco: { layout: "oculto" } },
  { id: "problema", tempo: 36, palco: { layout: "oculto" } },
  { id: "porque", tempo: 21, palco: { layout: "oculto" } },
  {
    id: "persona",
    tempo: 22,
    palco: { layout: "direita", filtro: "Calçados", box: 43, cam: camDeCima(43), telhado: false, atraso: 0.6 },
  },
  { id: "solucao", tempo: 24, palco: { layout: "direita", giro: true, giroVel: 0.7, cam: CAM.lado } },
  {
    id: "chat",
    tempo: 27,
    passos: PASSOS_CHAT.length,
    palco: (p) =>
      [
        { layout: "esquerda", box: 12, atraso: 0.9 },
        { layout: "esquerda", filtro: "Calçados", cam: CAM.geral, atraso: 1.6 },
        { layout: "esquerda", filtro: "Calçados", box: 43, atraso: 1.2 },
        { layout: "esquerda", filtro: "Calçados", box: 43 },
        { layout: "esquerda", box: 43 },
      ].map((x) => ({ ...x, telhado: false }))[p],
  },
  { id: "pontos", tempo: 22, palco: { layout: "oculto" } },
  { id: "totem", tempo: 15, palco: { layout: "planta", modo: "2d" } },
  { id: "diferencial", tempo: 25, palco: { layout: "oculto" } },
  { id: "financeiro", tempo: 40, palco: { layout: "oculto" } },
  { id: "proximos", tempo: 14, palco: { layout: "oculto" } },
  { id: "fim", tempo: 14, palco: { layout: "cheio", giro: true, giroVel: 0.35, cam: CAM.capa } },
];

// Slides que trocam o azul da marca pelo verde (o "OVE" do logo), intercalando.
const VERDES = new Set(["problema", "persona", "pontos", "diferencial", "proximos"]);
const corDe = (id) => (VERDES.has(id) ? "verde" : "azul");

const QUADROS = SLIDES.flatMap((s, i) =>
  Array.from({ length: s.passos ?? 1 }, (_, passo) => ({ slide: i, passo }))
);

// Segundos em que cada quadro deveria começar, para o cronômetro dizer se a
// fala está adiantada ou atrasada.
const META_QUADRO = QUADROS.reduce((acc, x, i) => {
  if (i === 0) return [0];
  const ant = QUADROS[i - 1];
  const s = SLIDES[ant.slide];
  return [...acc, acc[i - 1] + s.tempo / (s.passos ?? 1)];
}, []);
// O pitch tem 5 minutos, ponto. Os `tempo` dos slides são repartidos para somar isso.
const TEMPO_TOTAL = 300;

const mmss = (s) => {
  const v = Math.floor(Math.abs(s));
  return `${s < 0 ? "−" : ""}${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};

// Funções tiradas do plano de ação (5W2H) do trabalho.
const MEMBROS = [
  { nome: "Gabriel Richard", papel: "Desenvolvimento e IA", d: "Vitrine, mapa, totem e a IA que escreve as ofertas." },
  { nome: "Rafael Jonker", papel: "Desenvolvimento e infraestrutura", d: "Servidor, publicação e o cadastro no WhatsApp." },
  { nome: "Juan Pedro", papel: "Campo e lojistas", d: "Mapeamento dos boxes e contato com os permissionários." },
  { nome: "Diego Inácio", papel: "Campo e lojistas", d: "Mapeamento dos boxes e contato com os permissionários." },
];
const EQUIPE = MEMBROS.map((m) => m.nome);

/* ---------- roteiro de fala (tecla N) ----------
   ~150 palavras por minuto: cada fala cabe no `tempo` do seu slide. */
const ROTEIRO = {
  capa: "Bom dia. Hoje a gente vai mostrar como levar os 60 boxes do Centro Público Comercial Geraldo Machado, em Maracanaú, para o celular de quem mora na cidade.",
  empresa: "SIMOVE quer dizer Sistema Impulsionador de Moda e Vendas. Somos uma empresa de soluções digitais para o comércio local, criada por quatro estudantes do IFCE. O Gabriel e o Rafael cuidam do desenvolvimento, da IA e da infraestrutura. O Juan e o Diego fazem o trabalho de campo: mapeiam os boxes e falam com os permissionários. Nosso primeiro cliente é o Centro Geraldo Machado.",
  problema: "O problema é a pouca presença digital do comércio local. Pro lojista: a oferta do dia fica na porta do box, e quem compra vai embora sem deixar contato. Pro cliente: de casa ele não sabe o que tem hoje no Centro, e lá dentro procura a loja no boca a boca, entre 60 boxes e quatro setores. E pro Centro: nenhum lugar junta o que cada box vende, onde fica e quando abre. Resultado: o movimento depende de quem passa na porta.",
  porque: "Por que agora? O Centro foi reaberto em 2023 com apoio da Prefeitura, então tem gestão disposta a investir. O cliente já usa Pix e WhatsApp todo dia: a gente não precisa ensinar nada novo. E existem outros centros populares na Grande Fortaleza com o mesmo problema.",
  persona: "Nossa persona é o Carlos, do Box 43, de sandálias. Ele divulga só no boca a boca e disputa cliente com outros oito boxes de calçados: se não tem a numeração, o cliente vai embora. Com o SIMOVE, a pergunta do cliente chega até ele, e quem responde primeiro vende.",
  solucao: "Com o SIMOVE, o lojista divulga, o cliente acha a loja e a compra vira ponto. Tudo pelo WhatsApp, sem aplicativo pra instalar. Ela atua em três momentos: antes da compra, com a oferta chegando no celular; durante, com a vitrine e o mapa pra achar o box; e depois, com pontos que viram desconto.",
  chat: "Vejam na prática. A Maria recebe a oferta do Box 12. Pergunta se tem sandália 37, e a pergunta vai pra todos os boxes de calçados ao mesmo tempo. O Box 43, do Carlos, responde primeiro e ganha a venda. Ela paga no Pix direto pro lojista, manda o comprovante, e a compra vira ponto no CPF e número no sorteio.",
  pontos: "Isso fecha um ciclo: o que a pessoa gasta no Centro volta pro Centro. A oferta chega, ela escolhe o box, a compra vira ponto e o ponto volta como desconto. Acima de um valor mínimo ainda entra na Compra Premiada, um sorteio mensal com prêmio comprado nos próprios boxes.",
  totem: "Pra quem já está no Centro, tem o totem na entrada. A planta interativa acende os boxes do segmento que a pessoa procura: modas, calçados, beleza, alimentação. Ela já roda no navegador hoje.",
  diferencial: "E a concorrência? Instagram, WhatsApp e Google servem uma loja de cada vez. Shopee e Mercado Livre vendem, mas fora do Centro. Só o SIMOVE junta os 60 boxes e fecha o ciclo da compra, e o lojista continua no Instagram. Além disso, trazemos parceiros que um box sozinho não teria: entregadores, designers e influenciadores com cupom próprio.",
  financeiro: "Cobramos do centro 4 mil reais por mês, uns 133 por box. Pra colocar no ar são 9.050 reais, uma vez só: protótipo e MVP com as lojas de aplicativo. Por mês, o fixo é 4.150, quase tudo marketing, e o que cresce com os clientes é a IA e as horas de dev. Com um centro só a gente fecha no vermelho, 1.800 reais por mês. Com o segundo a operação já se paga, e com cinco o resultado passa de 10 mil por mês. Valores antes do Simples Nacional.",
  proximos: "E boa parte disso já está no ar: landing, vitrine das 60 lojas, totem e consulta de pontos. Falta ligar o WhatsApp Business oficial, instalar o totem e regulamentar o sorteio.",
  fim: "Resumindo: os 60 boxes no WhatsApp que a cidade já usa, R$ 4 mil por centro e a meta de dois centros pra pagar a operação. Obrigado, e o protótipo está em simove.gabrielrichard.dev.",
};

const palcoDe = ({ slide, passo }) => {
  const p = SLIDES[slide].palco;
  return typeof p === "function" ? p(passo) : p;
};

const quadroDoHash = () => {
  const n = Number(window.location.hash.replace("#", "")) - 1;
  return Number.isInteger(n) && n >= 0 && n < QUADROS.length ? n : 0;
};

/* ───────────────────────────── app ───────────────────────────── */
export default function PitchApp() {
  const [q, setQ] = useState(quadroDoHash);
  const quadro = QUADROS[q];
  const slide = SLIDES[quadro.slide];
  const palco = palcoDe(quadro);

  const ir = useCallback((n) => setQ(Math.max(0, Math.min(QUADROS.length - 1, n))), []);

  // O slide que sai continua montado por meio segundo, animando a saída. É
  // derivado durante o render (e não num efeito) para o slide antigo não ser
  // desmontado nem por um quadro antes da animação começar.
  const [vis, setVis] = useState({ atual: slide.id, passo: quadro.passo, saindo: null, saindoPasso: 0 });
  if (vis.atual !== slide.id) {
    setVis({ atual: slide.id, passo: quadro.passo, saindo: vis.atual, saindoPasso: vis.passo });
  } else if (vis.passo !== quadro.passo) {
    setVis({ ...vis, passo: quadro.passo });
  }
  useEffect(() => {
    if (!vis.saindo) return;
    const t = setTimeout(() => setVis((v) => ({ ...v, saindo: null })), 650);
    return () => clearTimeout(t);
  }, [vis.saindo]);

  // Modo automático: avança sozinho, mais rápido dentro da conversa.
  const [auto, setAuto] = useState(false);
  useEffect(() => {
    if (!auto) return;
    if (q === QUADROS.length - 1) {
      setAuto(false);
      return;
    }
    const ms = (slide.tempo / (slide.passos ?? 1)) * 1000;
    const t = setTimeout(() => setQ((v) => Math.min(QUADROS.length - 1, v + 1)), ms);
    return () => clearTimeout(t);
  }, [auto, q, slide]);

  // Cronômetro: dispara sozinho ao sair da capa e volta a 0:00 quando a capa
  // reaparece. O botão (ou T) pausa e retoma; o zerar (botão ou R) volta a
  // 0:00 parado, e ele recomeça no próximo slide.
  const [crono, setCrono] = useState({ acumulado: 0, desde: null });
  useEffect(() => {
    if (q === 0) setCrono({ acumulado: 0, desde: null });
    else setCrono((c) => (c.desde === null && c.acumulado === 0 ? { acumulado: 0, desde: Date.now() } : c));
  }, [q]);
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (crono.desde === null) return;
    const t = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(t);
  }, [crono.desde]);
  const rodando = crono.desde !== null;
  const decorrido = crono.acumulado + (rodando ? Math.max(0, agora - crono.desde) / 1000 : 0);
  const alternarCrono = useCallback(() => {
    const t = Date.now();
    setAgora(t);
    setCrono((c) =>
      c.desde === null ? { ...c, desde: t } : { acumulado: c.acumulado + (t - c.desde) / 1000, desde: null }
    );
  }, []);
  const zerarCrono = useCallback(() => setCrono({ acumulado: 0, desde: null }), []);

  const [notas, setNotas] = useState(false);

  useEffect(() => {
    history.replaceState(null, "", `#${q + 1}`);
  }, [q]);

  useEffect(() => {
    document.title = "SIMOVE · Pitch";
    const onKey = (e) => {
      if (e.target.closest?.("input, textarea")) return;
      const k = e.key;
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(k)) {
        e.preventDefault();
        setQ((v) => Math.min(QUADROS.length - 1, v + 1));
      } else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(k)) {
        e.preventDefault();
        setQ((v) => Math.max(0, v - 1));
      } else if (k === "Home") setQ(0);
      else if (k === "End") setQ(QUADROS.length - 1);
      else if (k.toLowerCase() === "f") telaCheia();
      else if (k.toLowerCase() === "p") setAuto((v) => !v);
      else if (k.toLowerCase() === "n") setNotas((v) => !v);
      else if (k.toLowerCase() === "t") alternarCrono();
      else if (k.toLowerCase() === "r") zerarCrono();
    };
    const onHash = () => setQ(quadroDoHash());
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onHash);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("hashchange", onHash);
    };
  }, [alternarCrono, zerarCrono]);

  /* ---- a cena ---- */
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const apiRef = useRef(null);
  const [cenaPronta, setCenaPronta] = useState(false);

  useEffect(() => {
    const api = createMapScene(canvasRef.current, wrapRef.current, {});
    apiRef.current = api;
    if (QUADROS[quadroDoHash()].slide === 0) {
      api.setMode("3d");
      api.posicionar(...CAM.abertura);
    }
    setCenaPronta(true);
    return () => {
      api.dispose();
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    const p = palco;
    const aplicar = () => {
      api.setMode(p.modo ?? "3d");
      api.setTelhado(p.telhado ?? true);
      api.setFilter(p.filtro ?? null);
      api.setGiro(!!p.giro, p.giroVel ?? 0.5);
      if (p.box) {
        api.select(p.box);
        api.voar(...(p.cam ?? enquadrar(p.box)));
      } else {
        api.select(null);
        if (p.cam) api.voar(...p.cam);
      }
    };
    if (!p.atraso) {
      aplicar();
      return;
    }
    const t = setTimeout(aplicar, p.atraso * 1000);
    return () => clearTimeout(t);
    // `palco` é derivado de `q`; depender do objeto recriaria o efeito a cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cenaPronta]);

  const Slide = COMPONENTES[slide.id];
  const Saindo = vis.saindo && vis.saindo !== slide.id ? COMPONENTES[vis.saindo] : null;

  return (
    <div className="pitch" data-palco={palco.layout}>
      <div ref={wrapRef} className="palco map-view" data-layout={palco.layout}>
        <canvas ref={canvasRef} />
      </div>

      <main className="pitch-slides">
        {Saindo && (
          <div key={vis.saindo} className="slide-camada slide-saida" data-cor={corDe(vis.saindo)} aria-hidden="true">
            <Saindo passo={vis.saindoPasso} apiRef={apiRef} ativo={false} />
          </div>
        )}
        <div key={slide.id} className="slide-camada" data-cor={corDe(slide.id)}>
          <Slide passo={quadro.passo} apiRef={apiRef} ativo />
        </div>
      </main>

      {notas && (
        <aside className="pitch-notas" aria-label="Roteiro do slide">
          <p className="notas-topo">
            Roteiro · {slide.tempo}s <span>N fecha</span>
          </p>
          <p>{ROTEIRO[slide.id]}</p>
        </aside>
      )}

      <Controles q={q} ir={ir} auto={auto} setAuto={setAuto} decorrido={decorrido}
        rodando={rodando}
        alternar={alternarCrono}
        zerar={zerarCrono}
      />
    </div>
  );
}

function telaCheia() {
  if (document.fullscreenElement) document.exitFullscreen();
  else document.documentElement.requestFullscreen?.();
}

/* ---------- barra de controle ---------- */
function Controles({ q, ir, auto, setAuto, decorrido, rodando, alternar, zerar }) {
  const atual = QUADROS[q];
  // Positivo: a fala passou da meta deste quadro.
  const desvio = decorrido - META_QUADRO[q];
  const ritmo = decorrido === 0 ? "" : desvio > 15 ? "is-atrasado" : desvio < -15 ? "is-adiantado" : "is-ok";
  return (
    <nav className="pitch-controles" aria-label="Navegação da apresentação">
      <div className={`pitch-cronometro ${ritmo}`}>
        <button
          onClick={alternar}
          aria-label={rodando ? "Pausar cronômetro" : "Iniciar cronômetro"}
          aria-pressed={rodando}
          title={`${rodando ? "Pausar" : "Iniciar"} (T) · meta deste slide: ${mmss(META_QUADRO[q])}`}
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            {rodando ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
        </button>
        <span className={rodando ? "" : "is-parado"}>
          {mmss(decorrido)} <span>/ {mmss(TEMPO_TOTAL)}</span>
        </span>
        <button onClick={zerar} aria-label="Zerar cronômetro" title="Zerar cronômetro (R)">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
      </div>
      <div className="pitch-progresso" aria-hidden="true">
        {SLIDES.map((s, i) => {
          const passos = s.passos ?? 1;
          const feito =
            i < atual.slide ? 1 : i > atual.slide ? 0 : (atual.passo + 1) / passos;
          return (
            <button
              key={s.id}
              className="pitch-seg"
              tabIndex={-1}
              onClick={() => ir(QUADROS.findIndex((x) => x.slide === i))}
            >
              <span style={{ transform: `scaleX(${feito})` }} />
            </button>
          );
        })}
      </div>
      <div className="pitch-botoes">
        <span className="pitch-contador">
          {String(atual.slide + 1).padStart(2, "0")} <span>/ {String(SLIDES.length).padStart(2, "0")}</span>
        </span>
        <button onClick={() => ir(q - 1)} disabled={q === 0} aria-label="Voltar">
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
        </button>
        <button onClick={() => ir(q + 1)} disabled={q === QUADROS.length - 1} aria-label="Avançar">
          <Icon name="arrow" className="h-4 w-4" />
        </button>
        <button
          onClick={() => setAuto((v) => !v)}
          aria-label={auto ? "Pausar modo automático" : "Modo automático"}
          aria-pressed={auto}
          className={`pitch-cheia ${auto ? "is-auto" : ""}`}
          title="Modo automático (P)"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
            {auto ? <path d="M7 5h4v14H7zM13 5h4v14h-4z" /> : <path d="M8 5v14l11-7z" />}
          </svg>
        </button>
        <button onClick={telaCheia} aria-label="Tela cheia" className="pitch-cheia">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
            <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
          </svg>
        </button>
      </div>
    </nav>
  );
}

/* ---------- entrada padrão de slide ---------- */
function useEntrada(ref, deps = []) {
  useGSAP(
    () => {
      gsap.from(".anim", {
        y: 34,
        autoAlpha: 0,
        duration: 0.8,
        ease: "power3.out",
        stagger: 0.07,
        delay: 0.3,
        clearProps: "opacity,visibility,transform",
      });
      gsap.from(".anim-x", {
        x: -40,
        autoAlpha: 0,
        duration: 0.8,
        ease: "power3.out",
        stagger: 0.09,
        delay: 0.45,
        // Sem isto a opacidade do fim da entrada fica escrita no elemento e a
        // classe do passo atual (que acende o item) não consegue mais mudá-la.
        clearProps: "opacity,visibility,transform",
      });
    },
    { scope: ref, dependencies: deps }
  );
}

function Numero({ valor, sufixo = "", prefixo = "", atraso = 0.3, duracao = 1.8 }) {
  const ref = useRef(null);
  useGSAP(() => {
    const o = { v: 0 };
    gsap.to(o, {
      v: valor,
      duration: duracao,
      delay: atraso,
      ease: "power2.out",
      onUpdate: () => {
        if (ref.current) ref.current.textContent = prefixo + Math.round(o.v).toLocaleString("pt-BR") + sufixo;
      },
    });
  });
  return (
    <span ref={ref}>
      {prefixo}0{sufixo}
    </span>
  );
}

function Eyebrow({ n, children }) {
  return (
    <p className="pitch-eyebrow anim">
      {n && <span>{n}</span>}
      {children}
    </p>
  );
}

/* ───────────────────────────── 1. capa ───────────────────────────── */
function Capa() {
  const ref = useRef(null);
  useEntrada(ref);
  useGSAP(
    () => {
      gsap.from(".linha-in", { yPercent: 115, duration: 1.1, ease: "power4.out", stagger: 0.12, delay: 0.7 });
    },
    { scope: ref }
  );
  return (
    <section ref={ref} className="slide slide-capa">
      <div className="capa-cartao vidro">
        <div className="anim flex items-center gap-3">
          <Logo className="h-12 w-12" />
          <Wordmark className="text-3xl" />
        </div>
        <h1 className="pitch-titulo mt-8">
          {["Soluções para", "centros"].map((l) => (
            <span key={l} className="linha">
              <span className="linha-in">{l}</span>
            </span>
          ))}
          <span className="linha">
            <span className="linha-in text-primary">comerciais.</span>
          </span>
        </h1>
        <p className="anim mt-6 max-w-xl text-lg text-muted-foreground">{HERO.sub}</p>
        <p className="anim mt-8 text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {BRAND.place} · {BRAND.city}
        </p>
        <p className="anim mt-2 text-sm font-semibold">{EQUIPE.join(" · ")}</p>
      </div>
      <p className="capa-dica anim">
        <kbd>→</kbd> avançar · <kbd>P</kbd> automático · <kbd>N</kbd> roteiro · <kbd>T</kbd> cronômetro · <kbd>F</kbd> tela cheia
      </p>
    </section>
  );
}

/* ───────────────────────────── a empresa ───────────────────────────── */
const FATOS = [
  ["O que fazemos", "Vitrine, mapa, ofertas e pontos para centros comerciais populares."],
  ["Para quem", "A gestão do centro contrata; lojistas e clientes usam."],
  ["Primeiro cliente", "Centro Público Comercial Geraldo Machado, em Maracanaú."],
];
const iniciais = (n) =>
  n
    .split(" ")
    .map((x) => x[0])
    .join("");

// O nome é a sigla: as letras entram primeiro e cada uma abre a sua palavra.
const SIGLA = [
  ["", "S", "istema"],
  ["", "I", "mpulsionador"],
  ["de ", "Mo", "da"],
  ["e ", "Ve", "ndas"],
];

function Empresa() {
  const ref = useRef(null);
  useEntrada(ref);
  useGSAP(
    () => {
      const tl = gsap.timeline({ delay: 0.5 });
      tl.from(".sigla-letra", { y: 36, autoAlpha: 0, duration: 0.55, ease: "back.out(2)", stagger: 0.14 })
        .from(
          ".sigla-resto",
          { maxWidth: 0, autoAlpha: 0, duration: 0.9, ease: "power3.inOut", stagger: 0.16, clearProps: "maxWidth,opacity,visibility" },
          "+=0.45"
        )
        .to(".sigla-letra", { scale: 1.18, duration: 0.22, ease: "power2.out", stagger: 0.08, yoyo: true, repeat: 1 }, "-=0.2")
        .from(".sigla-traco", { scaleX: 0, duration: 0.8, ease: "power3.out" }, "-=0.3");
    },
    { scope: ref }
  );
  return (
    <section ref={ref} className="slide slide-dividido">
      <div className="slide-texto">
        <Eyebrow>A empresa</Eyebrow>
        <div className="anim flex items-center gap-4">
          <Logo className="h-16 w-16" />
          <Wordmark className="text-5xl" />
        </div>
        <h2 className="sigla mt-6" aria-label="Sistema Impulsionador de Moda e Vendas">
          {SIGLA.map(([pre, letra, resto]) => (
            <span key={letra} className="sigla-grupo" aria-hidden="true">
              {pre && <span className="sigla-resto">{pre}</span>}
              <span className={`sigla-letra ${letra === "S" || letra === "I" ? "" : "sigla-verde"}`}>{letra}</span>
              <span className="sigla-resto">{resto}</span>
            </span>
          ))}
          <span className="sigla-traco" aria-hidden="true" />
        </h2>
        <p className="anim mt-4 text-xl text-muted-foreground">
          Soluções digitais para o <b className="text-foreground">comércio local.</b>
        </p>
        <dl className="mt-7 space-y-4">
          {FATOS.map(([t, d]) => (
            <div key={t} className="anim-x">
              <dt className="dor-quem">{t}</dt>
              <dd className="text-xl font-bold leading-snug">{d}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="slide-visual">
        <p className="pitch-eyebrow anim">Quem somos · IFCE 2026.2</p>
        <div className="membros">
          {MEMBROS.map((m) => (
            <article key={m.nome} className="membro anim">
              <span className="membro-avatar" aria-hidden="true">
                {iniciais(m.nome)}
              </span>
              <p className="mt-4 text-xl font-extrabold leading-tight">{m.nome}</p>
              <p className="membro-papel">{m.papel}</p>
              <p className="mt-2 text-sm text-muted-foreground">{m.d}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────── 2. problema ─────────────────────────────
   Uma dor para cada lado: quem vende, quem compra e quem administra. */
const DORES = [
  {
    quem: "O lojista",
    t: "Não tem como divulgar.",
    d: "A oferta do dia fica na porta do box. Quem compra vai embora sem deixar contato, e o box não tem como chamar de volta.",
  },
  {
    quem: "O cliente",
    t: "Não acha a loja nem a oferta.",
    d: "De casa, não sabe o que tem hoje no Centro. Lá dentro, procura entre 60 boxes e 4 setores no boca a boca.",
  },
  {
    quem: "O Centro",
    t: "A informação está espalhada.",
    d: "Nenhum lugar junta o que cada box vende, onde fica e quando abre.",
  },
];

function Problema() {
  const ref = useRef(null);
  useEntrada(ref);
  // As três dores e o resultado entram juntos, sem escada.
  useGSAP(
    () => {
      gsap.from(".dor, .dor-resultado", {
        autoAlpha: 0,
        y: 24,
        duration: 0.8,
        ease: "power3.out",
        delay: 0.4,
        clearProps: "opacity,visibility,transform",
      });
    },
    { scope: ref }
  );
  return (
    <section ref={ref} className="slide slide-dividido">
      <div className="slide-texto">
        <Eyebrow n="01">O problema · pouca presença digital</Eyebrow>
        <h2 className="pitch-h2 anim">
          Sessenta lojas que a cidade <span className="text-primary">não vê de casa.</span>
        </h2>
        <ol className="mt-8 space-y-3">
          {DORES.map((x, i) => (
            <li key={x.quem} className="dor">
              <span className="dor-n">{i + 1}</span>
              <div className="min-w-0">
                <p className="dor-quem">{x.quem}</p>
                <p className="dor-t">{x.t}</p>
                <p className="dor-d">{x.d}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="dor-resultado">
          Resultado: o movimento depende de quem passa na porta.
        </p>
      </div>
      <div className="slide-visual">
        <div className="problema-foto hero-fundo anim">
          <img src={PHOTOS.entrada.src} alt={PHOTOS.entrada.alt} className="hero-img problema-img" />
          <div className="problema-stats">
            {STATS.map((s, i) => (
              <div key={s.label} className="anim">
                <p className="problema-num">
                  <Numero valor={s.value} sufixo={s.suffix} atraso={0.4 + i * 0.15} />
                </p>
                <p className="font-bold">{s.label}</p>
                <p className="text-xs opacity-80">{s.note}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="caption anim mt-3">{PHOTOS.entrada.caption}</p>
      </div>
    </section>
  );
}

/* ───────────────────────────── 3. solução ───────────────────────────── */
function Solucao() {
  const ref = useRef(null);
  useEntrada(ref);
  return (
    <section ref={ref} className="slide slide-esquerda">
      <div className="slide-texto">
        <Eyebrow n="04">A solução</Eyebrow>
        <h2 className="pitch-h2 anim">
          O lojista divulga, o cliente acha a loja <span className="text-primary">e a compra vira ponto.</span>
        </h2>
        <p className="anim mt-5 text-lg text-muted-foreground">Tudo pelo WhatsApp, sem aplicativo para instalar. Em três momentos:</p>
        <div className="mt-8 space-y-4">
          {PILLARS.map((p) => (
            <div key={p.id} className="pilar anim-x">
              <span className="pilar-n">{p.n}</span>
              <div className="min-w-0">
                <p className="text-xl font-extrabold leading-tight">{p.title}</p>
                <p className="text-muted-foreground">{p.lead}</p>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {p.features.map((f) => (
                    <span key={f.title} className="chip">
                      <Icon name={f.icon} className="h-3.5 w-3.5" />
                      {f.title}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="palco-legenda anim">Maquete 3D do galpão: 70 boxes em duas alas</p>
    </section>
  );
}

/* ───────────────────────────── 4. a conversa ───────────────────────────── */
function Chat({ passo }) {
  const ref = useRef(null);
  const corpoRef = useRef(null);
  useEntrada(ref);

  // Mensagens novas do passo entram em sequência; a do SIMOVE e a da loja vêm
  // depois de um "digitando…". Layout, e não efeito comum: sem ele a mensagem
  // aparece pronta por um quadro antes de ser escondida.
  useLayoutEffect(() => {
    const corpo = corpoRef.current;
    if (!corpo) return;
    const novos = [...corpo.querySelectorAll(`[data-passo="${passo}"]`)];
    const dots = corpo.querySelector(".digitando");
    gsap.set(novos, { display: "none", autoAlpha: 0, y: 14, scale: 0.96 });
    const tl = gsap.timeline({ delay: passo === 0 ? 0.8 : 0.3 });
    novos.forEach((el) => {
      if (el.dataset.de !== "maria") {
        tl.set(dots, { display: "flex" })
          .fromTo(dots, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.2 })
          .to({}, { duration: 0.75 })
          .set(dots, { display: "none" });
      }
      tl.set(el, { display: "flex" }).to(el, {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.4,
        ease: "back.out(1.7)",
      });
      tl.to({}, { duration: 0.3 });
    });
    return () => {
      tl.kill();
      gsap.set(novos, { clearProps: "all" });
      gsap.set(dots, { display: "none" });
    };
  }, [passo]);

  const visiveis = CHAT.filter((m) => m.passo <= passo);

  return (
    <section ref={ref} className="slide slide-chat">
      <div className="chat-coluna">
        <div className="celular anim">
          <div className="celular-tela">
            <header className="zap-topo">
              <span className="zap-avatar">
                <Logo className="h-7 w-7" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold leading-tight">SIMOVE Maracanaú</p>
                <p className="zap-sub">conta comercial</p>
              </div>
            </header>
            <div ref={corpoRef} className="zap-corpo">
              <p className="zap-dia">HOJE</p>
              {visiveis.map((m, i) => (
                <Mensagem key={i} m={m} />
              ))}
              <div className="digitando" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
            </div>
            <div className="zap-campo">
              <span>Mensagem</span>
            </div>
          </div>
        </div>

        <div className="chat-passos">
          <Eyebrow n="05">A conversa</Eyebrow>
          <h2 className="pitch-h3 anim">Do aviso ao ponto, num chat só.</h2>
          <ol className="mt-6 space-y-1">
            {PASSOS_CHAT.map((s, i) => (
              <li key={s.t} className={`passo anim-x ${i === passo ? "is-atual" : i < passo ? "is-feito" : ""}`}>
                <span className="passo-n">{i < passo ? <Icon name="check" className="h-4 w-4" /> : i + 1}</span>
                <div className="min-w-0">
                  <p className="font-bold leading-tight">{s.t}</p>
                  <p className="passo-d">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <EtiquetaPalco passo={passo} />
    </section>
  );
}

function Mensagem({ m }) {
  const minha = m.de === "maria";
  return (
    <div className={`msg ${minha ? "msg-minha" : ""}`} data-passo={m.passo} data-de={m.de}>
      <div className={`balao ${minha ? "balao-minha" : ""}`}>
        {m.nome && <p className="balao-nome">{m.nome}</p>}
        {m.texto && <p>{m.texto}</p>}
        {m.anexo && (
          <p className="balao-anexo">
            <span className="anexo-icone">PDF</span>
            {m.anexo}
          </p>
        )}
        {m.mapa && (
          <div className="balao-mapa">
            <Icon name="pin" className="h-5 w-5 shrink-0 text-warning" />
            <div>
              <p className="font-bold">
                Box {B43.n} · Setor {B43.s[0].toUpperCase() + B43.s.slice(1)}
              </p>
              <p className="text-[12px] opacity-70">Ver no mapa do Centro</p>
            </div>
          </div>
        )}
        {m.pontos && (
          <div className="balao-pontos">
            <p className="pontos-mais">
              <Numero valor={40} prefixo="+" sufixo=" pontos" atraso={2.1} duracao={1.1} />
            </p>
            <p>no seu CPF. Faltam 30 para o próximo desconto.</p>
            <p className="pontos-sorte">
              <Icon name="gift" className="h-4 w-4" /> Número {PRIZE.ticket.join("")} na Compra Premiada
            </p>
          </div>
        )}
        <span className="balao-hora">{minha ? "09:4" + (m.passo + 2) + " ✓✓" : "09:4" + (m.passo + 1)}</span>
      </div>
    </div>
  );
}

function EtiquetaPalco({ passo }) {
  const textos = [
    [`Box ${B12.n}`, B12.name, "publicou a oferta do dia"],
    [`${CALCADOS} boxes`, "de calçados", "receberam a pergunta"],
    [`Box ${B43.n}`, B43.name, "respondeu primeiro"],
    [`Box ${B43.n}`, "Pix no código do box", "o dinheiro cai no permissionário"],
    ["+40 pontos", "no CPF da Maria", "e um número na Compra Premiada"],
  ];
  const [a, b, c] = textos[passo];
  const ref = useRef(null);
  useGSAP(
    () => {
      gsap.fromTo(ref.current, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5, delay: 1, ease: "power3.out" });
    },
    { dependencies: [passo] }
  );
  return (
    <div ref={ref} className="palco-etiqueta">
      <p className="etiqueta-a">{a}</p>
      <p className="etiqueta-b">{b}</p>
      <p className="etiqueta-c">{c}</p>
    </div>
  );
}

/* ───────────────────────────── 5. pontos ───────────────────────────── */
function Pontos() {
  const ref = useRef(null);
  useEntrada(ref);
  useGSAP(
    () => {
      gsap.from(".linha-tempo-fio span", { scaleX: 0, duration: 1.6, ease: "power2.inOut", delay: 0.4 });
      gsap.fromTo(
        ".reel-strip",
        { yPercent: 0 },
        {
          yPercent: (i) => -((20 + Number(PRIZE.ticket[i])) / 30) * 100,
          duration: 2.4,
          ease: "power4.out",
          stagger: 0.12,
          delay: 0.9,
        }
      );
    },
    { scope: ref }
  );
  return (
    <section ref={ref} className="slide slide-largo">
      <Eyebrow n="06">O ciclo</Eyebrow>
      <h2 className="pitch-h2 anim max-w-4xl">
        O que a pessoa gasta no Centro <span className="text-primary">volta para o Centro.</span>
      </h2>

      <div className="linha-tempo">
        <div className="linha-tempo-fio" aria-hidden="true">
          <span />
        </div>
        {STEPS.map((s) => (
          <div key={s.k} className="etapa anim">
            <span className="etapa-k">{s.k}</span>
            <p className="mt-4 text-xl font-extrabold leading-tight">{s.title}</p>
            <p className="mt-2 text-muted-foreground">{s.body}</p>
          </div>
        ))}
      </div>

      <div className="premiada anim">
        <div>
          <p className="pitch-eyebrow">
            <span>
              <Icon name="gift" className="h-4 w-4" />
            </span>
            {PRIZE.n}
          </p>
          <p className="mt-2 text-2xl font-extrabold leading-tight">{PRIZE.title}</p>
          <ul className="mt-3 space-y-1 text-muted-foreground">
            {PRIZE.points.map(([a, b]) => (
              <li key={a}>
                <b className="text-foreground">{a}</b> {b}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex gap-1.5" role="img" aria-label={`Número da sorte ${PRIZE.ticket.join("")}`}>
          {PRIZE.ticket.map((d, i) => (
            <div key={i} className="reel" aria-hidden="true">
              <div className="reel-strip">
                {Array.from({ length: 30 }, (_, j) => (
                  <div key={j}>{j % 10}</div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────── 6. totem ───────────────────────────── */
function Totem({ apiRef, ativo }) {
  const ref = useRef(null);
  const [i, setI] = useState(0);
  useEntrada(ref);

  // A planta acende um segmento por vez, como alguém escolhendo no totem.
  useEffect(() => {
    if (!ativo) return;
    const t = setInterval(() => setI((v) => (v + 1) % SEG_FILTERS.length), 2200);
    return () => clearInterval(t);
  }, [ativo]);
  const seg = SEG_FILTERS[i];
  const acesos = BOXES.filter((b) => b.seg === seg).length;
  useEffect(() => {
    // O slide que está saindo não pode reacender um filtro por cima do próximo.
    if (!ativo) return;
    // Espera o palco trocar para a planta antes do primeiro filtro.
    const t = setTimeout(() => apiRef.current?.setFilter(seg), i === 0 ? 900 : 0);
    return () => clearTimeout(t);
  }, [seg, i, apiRef, ativo]);

  return (
    <section ref={ref} className="slide slide-totem">
      <div className="totem-cartao vidro">
        <Eyebrow n="07">{MAP.n}</Eyebrow>
        <h2 className="pitch-h3 anim">{MAP.title}</h2>
        <p className="anim mt-4 text-muted-foreground">{MAP.lead}</p>
        <div className="anim mt-6">
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Procurando agora</p>
          <p key={seg} className="totem-seg">
            {seg}
            <span>
              {acesos} {acesos === 1 ? "box aceso" : "boxes acesos"}
            </span>
          </p>
        </div>
        <img src={PHOTOS.totem.src} alt={PHOTOS.totem.alt} className="totem-foto anim" />
        <p className="caption mt-2">{PHOTOS.totem.caption}</p>
      </div>
    </section>
  );
}

/* ───────────────────────────── 8. próximos passos ───────────────────────────── */
const PROXIMOS = [
  ["Ligar o WhatsApp Business", "As ofertas e a busca nos boxes saem pelo número oficial do Centro."],
  ["Totem na entrada", "A planta interativa já roda no navegador. Falta o equipamento no corredor."],
  ["Pontos pelo Pix confirmado", "O saldo passa a vir do histórico de Pix de cada box."],
  ["Compra Premiada regulamentada", "Autorização prévia do Ministério da Fazenda antes do primeiro sorteio."],
];

function QrLanding({ className = "" }) {
  return (
    <div className={`qr-bloco ${className}`}>
      <img src="/qr-landing.svg" alt="QR code para simove.gabrielrichard.dev" className="qr" />
      <p>
        Aponte a câmera
        <b>simove.gabrielrichard.dev</b>
      </p>
    </div>
  );
}

const PRONTO = [
  ["Landing", "simove.gabrielrichard.dev"],
  ["Vitrine das 60 lojas", "/catalogo"],
  ["Totem com a planta", "/totem"],
  ["Consulta de pontos", "/pontos"],
];

function Proximos() {
  const ref = useRef(null);
  useEntrada(ref);
  return (
    <section ref={ref} className="slide slide-largo">
      <Eyebrow n="10">Próximos passos</Eyebrow>
      <h2 className="pitch-h2 anim max-w-4xl">
        O protótipo está no ar. <span className="text-primary">Falta ligar na tomada.</span>
      </h2>
      <div className="proximos-grade">
        <ol className="space-y-3">
          {PROXIMOS.map(([t, d], i) => (
            <li key={t} className="proximo anim-x">
              <span className="proximo-n">{i + 1}</span>
              <div>
                <p className="text-xl font-extrabold leading-tight">{t}</p>
                <p className="mt-1 text-muted-foreground">{d}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="pronto chapa anim">
          <p className="text-xs font-bold uppercase tracking-[0.14em] opacity-80">Já dá para abrir</p>
          <ul className="mt-4 space-y-3">
            {PRONTO.map(([t, u]) => (
              <li key={t} className="flex items-center gap-3">
                <Icon name="check" className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-bold leading-tight">{t}</p>
                  <p className="text-sm opacity-80">{u}</p>
                </div>
              </li>
            ))}
          </ul>
          <QrLanding className="mt-6" />
        </div>
      </div>
    </section>
  );
}

/* ───────────────────────────── 9. fim ───────────────────────────── */
function Fim() {
  const ref = useRef(null);
  useEntrada(ref);
  return (
    <section ref={ref} className="slide slide-fim">
      <div className="fim-cartao vidro">
        <div className="anim flex justify-center">
          <Logo className="h-16 w-16" />
        </div>
        <p className="anim mt-5">
          <Wordmark className="text-5xl" />
        </p>
        <p className="pitch-titulo anim mt-6">Obrigado.</p>
        <QrLanding className="anim mt-6 justify-center" />
        <p className="anim mt-6 font-semibold">{EQUIPE.join(" · ")}</p>
        <p className="caption anim mt-6">
          Projeto de hackathon, sem vínculo oficial com a Prefeitura. {PHOTOS.credit}
        </p>
      </div>
    </section>
  );
}

/* ───────────────────────────── 2. por que agora ───────────────────────────── */
const AGORA = [
  ["Reaberto em outubro de 2023", "60 boxes e 1.200 m², com apoio da Prefeitura e gestão querendo movimento."],
  ["Pix e WhatsApp já são hábito", "Não é preciso ensinar o cliente a usar nada novo."],
  ["O comércio local ainda é offline", "A divulgação é a placa na porta e o boca a boca."],
  ["Não é só um centro", "Há outros centros comerciais populares na Grande Fortaleza."],
];

function PorQue() {
  const ref = useRef(null);
  useEntrada(ref);
  return (
    <section ref={ref} className="slide slide-dividido">
      <div className="slide-texto">
        <Eyebrow n="02">Por que agora</Eyebrow>
        <h2 className="pitch-h2 anim">
          O Centro reabriu. O cliente <span className="text-primary">já está no Pix e no WhatsApp.</span>
        </h2>
        <ol className="mt-10 space-y-5">
          {AGORA.map(([t, d], i) => (
            <li key={t} className="anim-x flex gap-5">
              <span className="dor-n">{i + 1}</span>
              <div>
                <p className="text-xl font-bold leading-snug">{t}</p>
                <p className="mt-1 text-muted-foreground">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
      <div className="slide-visual">
        <div className="problema-foto anim">
          <img src={PHOTOS.fachada.src} alt={PHOTOS.fachada.alt} className="problema-img" />
        </div>
        <p className="caption anim mt-3">{PHOTOS.fachada.caption}</p>
      </div>
    </section>
  );
}


/* ───────────────────────────── 3. persona ─────────────────────────────
   Uma persona só, ilustrativa: o Carlos é o Box 43, o mesmo que vende na
   conversa logo depois. A maquete acende os boxes de calçados ao lado. */
const PERSONA = {
  nome: "Carlos",
  idade: 45,
  b: B43,
  frase: "Quando não tenho a numeração, o cliente vai embora e não volta.",
  campos: [
    ["Hoje", "Divulga só no boca a boca."],
    ["A dor", `Disputa cliente com outros ${CALCADOS - 1} boxes de calçados.`],
    ["Com o SIMOVE", "Recebe a pergunta \"tem 37?\" e vende primeiro."],
  ],
};
const setorNome = (s) => s[0].toUpperCase() + s.slice(1);

function Persona() {
  const ref = useRef(null);
  useEntrada(ref);
  const p = PERSONA;
  return (
    <section ref={ref} className="slide slide-esquerda">
      <div className="slide-texto">
        <Eyebrow n="03">Persona</Eyebrow>
        <article className="persona persona-unica anim" style={{ "--setor": `var(--color-setor-${p.b.s})` }}>
          <header className="persona-topo">
            <span className="persona-avatar" aria-hidden="true">
              {p.nome[0]}
            </span>
            <div className="min-w-0">
              <p className="pitch-h3">
                {p.nome}, {p.idade}
              </p>
              <p className="text-muted-foreground">
                Permissionário · Box {p.b.n} · {p.b.name}
              </p>
              <p className="persona-setor">
                {p.b.seg} · Setor {setorNome(p.b.s)}
              </p>
            </div>
          </header>
          <blockquote className="persona-frase">“{p.frase}”</blockquote>
          <dl className="persona-campos">
            {p.campos.map(([t, d], i) => (
              <div key={t} className={`anim-x ${i === p.campos.length - 1 ? "persona-simove" : ""}`}>
                <dt>{t}</dt>
                <dd>{d}</dd>
              </div>
            ))}
          </dl>
        </article>
        <p className="caption anim mt-3">Persona ilustrativa, montada a partir dos boxes do Centro.</p>
      </div>
      <p className="palco-legenda anim">
        Box {p.b.n} e os outros {CALCADOS - 1} boxes de calçados
      </p>
    </section>
  );
}

/* ───────────────────────────── 8. diferencial ─────────────────────────────
   Mapa de posicionamento qualitativo (não é dado medido): x vai de "uma loja
   por vez" a "o centro inteiro", y de "só divulga" a "fecha a compra e traz o
   cliente de volta". Posições em %, a partir do canto inferior esquerdo. */
const RIVAIS = [
  { nome: "Instagram", x: 10, y: 32 },
  { nome: "WhatsApp Business", x: 12, y: 56 },
  { nome: "Google Perfil da Empresa", x: 28, y: 12 },
  { nome: "Shopee e Mercado Livre", x: 22, y: 80 },
];
const PORQUES = [
  ["Feito para centro comercial"],
  ["Fecha o ciclo: oferta, Pix e ponto"],
  ["O lojista continua no Instagram"],
  [
    "Rede de parceiros",
    [
      ["bag", "Entregadores"],
      ["spark", "Designers"],
      ["ticket", "Influenciadores"],
    ],
  ],
];

function Diferencial() {
  const ref = useRef(null);
  useEntrada(ref);
  useGSAP(
    () => {
      gsap.from(".pos-rival", { scale: 0, autoAlpha: 0, duration: 0.6, ease: "back.out(1.8)", delay: 0.7, clearProps: "transform,opacity,visibility" });
      gsap.from(".pos-simove", { scale: 0, autoAlpha: 0, duration: 0.8, ease: "back.out(2)", delay: 1.3, clearProps: "transform,opacity,visibility" });
    },
    { scope: ref }
  );
  return (
    <section ref={ref} className="slide slide-largo">
      <Eyebrow n="08">Diferencial</Eyebrow>
      <h2 className="pitch-h2 anim max-w-5xl">
        Só o SIMOVE junta <span className="text-primary">o Centro inteiro.</span>
      </h2>
      <div className="pos-grade">
        <div
          className="pos anim"
          role="img"
          aria-label="Mapa de posicionamento: só o SIMOVE atende o centro inteiro e fecha a compra"
        >
          <div className="pos-area">
            <span className="pos-alvo" aria-hidden="true" />
            {RIVAIS.map((r) => (
              <div key={r.nome} className="pos-ponto pos-rival" style={{ left: `${r.x}%`, bottom: `${r.y}%` }}>
                <i />
                <p>
                  <b>{r.nome}</b>
                </p>
              </div>
            ))}
            <div className="pos-ponto pos-simove" style={{ left: "72%", bottom: "80%" }}>
              <i />
              <p>
                <b>SIMOVE</b>
              </p>
            </div>
          </div>
          <p className="pos-eixo pos-eixo-x">
            Uma loja por vez <b>→</b> O centro inteiro
          </p>
          <p className="pos-eixo pos-eixo-y">
            Só divulga <b>→</b> Fecha a compra e traz de volta
          </p>
        </div>
        <ol className="space-y-3">
          {PORQUES.map(([t, parceiros], i) => (
            <li key={t} className={`proximo anim-x ${parceiros ? "proximo-parceiros" : ""}`}>
              <span className="proximo-n">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-xl font-extrabold leading-tight">{t}</p>
                {parceiros && (
                  <ul className="parceiros">
                    {parceiros.map(([icone, nome]) => (
                      <li key={nome}>
                        <span className="parceiro-icone">
                          <Icon name={icone} className="h-4 w-4" />
                        </span>
                        {nome}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </li>
          ))}
        </ol>
      </div>
      <p className="caption anim mt-4">Posições qualitativas, para comparar o que cada ferramenta entrega.</p>
    </section>
  );
}

/* ───────────────────────────── 10. custos e retorno ───────────────────────────── */
const INVESTIMENTO = [
  {
    t: "Protótipo",
    total: 5560,
    itens: [
      ["Desenvolvimento (60 h × R$ 80)", 4800],
      ["Claude (assinatura)", 400],
      ["Alimentação", 300],
      ["Gemini (API) + servidor", 60],
    ],
  },
  {
    t: "MVP e publicação",
    total: 3490,
    itens: [
      ["Desenvolvimento (30 h × R$ 80)", 2400],
      ["Apple Store (conta anual)", 500],
      ["Claude (assinatura)", 400],
      ["Play Store + Gemini + VPS", 190],
    ],
  },
];
const FIXO = [
  ["Marketing (equipe)", 3000],
  ["Publicidade", 1000],
  ["Hospedagem", 150],
];
const reais = (v) => "R$ " + v.toLocaleString("pt-BR");

// [centros, horas de dev por semana, receita, gastos] — planilha do modelo de negócio.
const CENARIOS = [
  [1, 5, 4000, 5800],
  [2, 8, 8000, 6970],
  [3, 10, 12000, 7900],
  [5, 13, 20000, 9520],
  [10, 20, 40000, 13450],
  [20, 30, 80000, 20350],
];
const TETO = 80000;
const sinal = (v) => (v < 0 ? "− " : "+ ") + reais(Math.abs(v));

function Financeiro() {
  const ref = useRef(null);
  useEntrada(ref);
  useGSAP(
    () => {
      gsap.from(".eq-barra", {
        scaleY: 0,
        transformOrigin: "bottom",
        duration: 1.1,
        ease: "power3.out",
        stagger: 0.06,
        delay: 0.6,
      });
      gsap.from(".eq-resultado", { autoAlpha: 0, y: 10, duration: 0.5, stagger: 0.12, delay: 1.4 });
    },
    { scope: ref }
  );
  return (
    <section ref={ref} className="slide slide-largo">
      <Eyebrow n="09">Custos e retorno</Eyebrow>
      <h2 className="pitch-h2 anim max-w-6xl">
        <span className="text-primary">R$ 9.050</span> para começar, e o{" "}
        <span className="text-primary">segundo centro</span> já paga a operação.
      </h2>
      <div className="fin-grade">
        <div className="space-y-3">
          <div className="custo-cartao anim">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">Investimento, uma vez</p>
            <p className="custo-total">{reais(9050)}</p>
            <ul className="mt-2 space-y-1">
              {INVESTIMENTO.map((b) => (
                <li key={b.t} className="custo-item">
                  <span>{b.t}</span>
                  <b>{reais(b.total)}</b>
                </li>
              ))}
            </ul>
          </div>
          <div className="custo-cartao custo-mensal anim">
            <p className="text-xs font-bold uppercase tracking-[0.12em] opacity-80">Operação por mês</p>
            <p className="custo-total">{reais(4150)} fixos</p>
            <ul className="mt-2 space-y-1">
              {FIXO.map(([n, v]) => (
                <li key={n} className="custo-item">
                  <span>{n}</span>
                  <b>{reais(v)}</b>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm opacity-90">
              <b>Cresce com os clientes:</b> IA (R$ 450 por centro) e dev a R$ 60/h.
            </p>
          </div>
        </div>
      <div className="eq anim">
        <div className="eq-legenda" aria-hidden="true">
          <span>
            <i className="eq-cor-receita" /> Receita / mês
          </span>
          <span>
            <i className="eq-cor-gastos" /> Gastos / mês
          </span>
        </div>
        <div className="eq-plot" role="img" aria-label="Receita e gastos mensais por número de centros">
          {[0, 20000, 40000, 60000, 80000].map((g) => (
            <div key={g} className="eq-grade" style={{ bottom: `${(g / TETO) * 100}%` }}>
              <span>{g === 0 ? "0" : `${g / 1000} mil`}</span>
            </div>
          ))}
          {CENARIOS.map(([c, h, r, g]) => (
            <div key={c} className={`eq-grupo ${c === 2 ? "is-equilibrio" : ""}`} tabIndex={0}>
              <p
                className={`eq-resultado ${r - g < 0 ? "is-neg" : ""}`}
                style={{ bottom: `calc(${(Math.max(r, g) / TETO) * 100}% + 6px)` }}
              >
                {sinal(r - g)}
              </p>
              <div className="eq-barras">
                <span className="eq-barra eq-cor-receita" style={{ height: `${(r / TETO) * 100}%` }} />
                <span className="eq-barra eq-cor-gastos" style={{ height: `${(g / TETO) * 100}%` }} />
              </div>
              <p className="eq-x">
                {c} {c === 1 ? "centro" : "centros"}
              </p>
              <div className="eq-dica" role="tooltip">
                <b>
                  {c} {c === 1 ? "centro" : "centros"} · dev {h} h/sem
                </b>
                <span>Receita {reais(r)}</span>
                <span>Gastos {reais(g)}</span>
                <span>Resultado {sinal(r - g)}</span>
              </div>
            </div>
          ))}
        </div>
        <table className="sr-only">
          <caption>Receita, gastos e resultado por mês</caption>
          <thead>
            <tr>
              <th>Centros</th>
              <th>Dev (h/sem)</th>
              <th>Receita</th>
              <th>Gastos</th>
              <th>Resultado</th>
            </tr>
          </thead>
          <tbody>
            {CENARIOS.map(([c, h, r, g]) => (
              <tr key={c}>
                <td>{c}</td>
                <td>{h}</td>
                <td>{reais(r)}</td>
                <td>{reais(g)}</td>
                <td>{sinal(r - g)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </div>
      <p className="caption anim mt-4">
        Receita: R$ 4.000 por centro por mês (≈ R$ 133 por box). Com 1 centro, cada box precisaria pagar R$ 193. Cada centro novo pede menos horas de dev. Valores antes do
        Simples Nacional; Claude e as lojas de apps cobram em dólar.
      </p>
    </section>
  );
}

const COMPONENTES = {
  capa: Capa,
  empresa: Empresa,
  problema: Problema,
  porque: PorQue,
  persona: Persona,
  solucao: Solucao,
  chat: Chat,
  pontos: Pontos,
  totem: Totem,
  diferencial: Diferencial,
  financeiro: Financeiro,
  proximos: Proximos,
  fim: Fim,
};
