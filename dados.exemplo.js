// Dados fictícios de exemplo (formato global v2). Para usar dados reais, crie dados.local.js
// com os mesmos globais: ele é carregado depois e sobrescreve este arquivo.
(function () {
  const pad = n => String(n).padStart(2, '0');
  const em = n => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

  window.CATEGORIAS = {
    'Casa':     { cor: 'orange', subs: ['Compras', 'Manutenção'] },
    'Estudos':  { cor: 'blue',   subs: ['Cursos'] },
    'Saúde':    { cor: 'green',  subs: ['Academia'] },
    'Finanças': { cor: 'purple', subs: [] }
  };

  window.TAREFAS_INICIAIS = [
    { id: 't1', titulo: 'Trocar a lâmpada da sala', categoria: 'Casa', subcategoria: 'Manutenção', data: em(0), prioridade: 'alta',
      valorMin: null, valorMax: null, feito: false, notas: 'Comprar uma de 9W, luz amarela.', subtarefas: [] },
    { id: 't2', titulo: 'Fazer a lista do mercado', categoria: 'Casa', subcategoria: 'Compras', data: em(1), prioridade: 'media',
      valorMin: 150, valorMax: 220, feito: false, notas: '',
      subtarefas: [{ t: 'Frutas e verduras', feito: true }, { t: 'Limpeza', feito: false }, { t: 'Café', feito: false }] },
    { id: 't3', titulo: 'Terminar o módulo 3 do curso', categoria: 'Estudos', subcategoria: 'Cursos', data: em(3), prioridade: 'media',
      valorMin: null, valorMax: null, feito: false, notas: '', subtarefas: [] },
    { id: 't4', titulo: 'Treino de pernas', categoria: 'Saúde', subcategoria: 'Academia', data: em(-1), prioridade: 'media',
      valorMin: null, valorMax: null, feito: false, notas: '', subtarefas: [] },
    { id: 't5', titulo: 'Pagar a fatura do cartão', categoria: 'Finanças', subcategoria: '', data: em(5), prioridade: 'alta',
      valorMin: 900, valorMax: 900, feito: false, notas: '', subtarefas: [] },
    { id: 't6', titulo: 'Comprar uma estante nova', categoria: 'Casa', subcategoria: 'Compras', data: null, prioridade: 'baixa',
      valorMin: 400, valorMax: 700, feito: false, notas: 'Pesquisar preços em três lojas.', subtarefas: [] },
    { id: 't7', titulo: 'Marcar consulta de rotina', categoria: 'Saúde', subcategoria: '', data: null, prioridade: 'media',
      valorMin: null, valorMax: null, feito: false, notas: '', subtarefas: [] },
    { id: 't8', titulo: 'Organizar as fotos do ano', categoria: 'Estudos', subcategoria: '', data: em(-3), prioridade: 'baixa',
      valorMin: null, valorMax: null, feito: true, notas: '', subtarefas: [] }
  ];

  window.PROJETOS_INICIAIS = [
    { id: 'p1', nome: 'App de receitas', cor: 'orange', status: 'Em andamento', ferramenta: 'Claude Code',
      descricao: 'Catálogo simples de receitas com busca por ingrediente.',
      local: 'C:\\Projetos\\receitas', link: '', inicio: em(-10), atualizado: em(-1), notas: 'Abrir com start.bat.',
      etapas: [{ t: 'Modelar os dados', feito: true }, { t: 'Tela de busca', feito: false }, { t: 'Publicar', feito: false }] },
    { id: 'p2', nome: 'Site do portfólio', cor: 'blue', status: 'Ideia', ferramenta: 'Claude.ai',
      descricao: 'Página pessoal com trabalhos e contato.',
      local: '', link: 'https://exemplo.com/portfolio', inicio: em(-2), atualizado: em(-2), notas: '', etapas: [] }
  ];
})();
