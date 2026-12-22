<div align="center">

# AllNotes

**Tarefas, calendário, gastos e notas privadas num lugar só. Funciona no celular e no computador, até sem internet.**

![HTML CSS JS](https://img.shields.io/badge/HTML%20%C2%B7%20CSS%20%C2%B7%20JS-sem%20build-17201d?style=for-the-badge)
![PWA](https://img.shields.io/badge/PWA-instal%C3%A1vel-5a45d6?style=for-the-badge)
![Supabase](https://img.shields.io/badge/Supabase-sincroniza%C3%A7%C3%A3o-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Idiomas](https://img.shields.io/badge/idiomas-PT%20%7C%20EN-0078D4?style=for-the-badge)

<img src="docs/inicio.png" width="820" alt="Tela Início do AllNotes com a data como título, semana, estatísticas e projetos">

</div>

---

## O que é

O AllNotes junta o que normalmente fica espalhado em vários apps: lista de tarefas, Kanban, calendário, controle de gastos, projetos e um cofre de notas cifradas. Não precisa de instalação nem de conta. Abra o `index.html` e use. Se quiser os dados em mais de um aparelho, entre com e-mail ou Google e ele sincroniza.

É um app de página única em HTML, CSS e JavaScript puro, sem etapa de build e sem framework.

## Recursos

| | |
|---|---|
| **Início que você monta** | Widgets numa grade de 48 colunas: data e hora, semana, estatísticas, projetos. Dá para mover, redimensionar e remover. |
| **Lista e Kanban** | A mesma janela de tarefas em lista ou em colunas. Arraste com mouse, toque ou teclado. Colunas editáveis. |
| **Calendário** | As tarefas com data e os compromissos (aniversário, consulta, viagem de vários dias) no mês. Clicar num dia abre a linha do tempo dele, hora a hora. |
| **Google Calendar** | Opcional. Cria uma agenda própria do AllNotes e nunca duplica eventos. |
| **Gastos** | Previsto, pago e falta pagar, por categoria. |
| **Projetos** | Cartões com progresso e detalhe de cada projeto. |
| **Notas** | Pastas com cor e ícone, notas em Markdown com prévia, fixar e busca. Uma nota pode ser ligada a tarefas, compromissos e projetos. Gravação automática. |
| **Vault** | Notas cifradas no seu navegador. Quem administra o banco só enxerga texto cifrado. |
| **Repetição e lembretes** | Tarefas recorrentes, lembrete com adiar e fila. |
| **Importar** | Notion, Obsidian, Google Keep, Trello, ClickUp, Todoist, TickTick, Google Tasks, CSV e texto. Um botão, origem reconhecida sozinha. Só adiciona e dá para desfazer. |
| **Sincronização** | Supabase com segurança por linha (RLS), cota por pessoa e fotos em bucket privado. |
| **Visual sóbrio** | Papel quente no claro, grafite no escuro, um acento só (verde-cipreste) e a fonte Geist. Segue o tema do sistema ou o que você escolher, com densidade ajustável. |
| **Português e inglês** | Segue o idioma do sistema ou o que você escolher. |

## Como fica

O visual segue o [sistema de design](docs/DESIGN_SYSTEM.md): neutros quentes, um acento, sem vidro nem gradiente, contraste calculado e alvos de toque de 44 px.

<table>
<tr>
<td width="50%"><img src="docs/tarefas.png" alt="Lista de tarefas agrupada por data"><br><sub><b>Tarefas:</b> grupos por data, filtros e categorias.</sub></td>
<td width="50%"><img src="docs/gastos-escuro.png" alt="Gastos no tema escuro"><br><sub><b>Gastos</b> no tema escuro: previsto, pago e falta pagar.</sub></td>
</tr>
</table>

<table>
<tr>
<td width="33%"><img src="docs/celular-inicio.png" alt="Início no celular"><br><sub><b>Início</b> no celular.</sub></td>
<td width="33%"><img src="docs/celular-tarefas.png" alt="Tarefas no celular"><br><sub><b>Tarefas</b> com barra de abas.</sub></td>
<td width="33%"><img src="docs/celular-calendario.png" alt="Calendário no celular, tema escuro"><br><sub><b>Calendário</b> no escuro, com agenda do dia.</sub></td>
</tr>
</table>

## Rodar no seu computador

Precisa só do Python 3 (ou qualquer servidor de arquivos estáticos).

```bash
git clone https://github.com/EMANON2U/AllNotes.git
cd AllNotes
iniciar.bat
```

O `iniciar.bat` abre `http://localhost:8080` e escuta só no seu computador (`127.0.0.1`), então ninguém na sua rede vê seus dados.

Sem configuração, o app roda só local: sem login, sem rede, tudo no `localStorage`. Para ver com dados de exemplo, os de `dados.exemplo.js` já entram na primeira abertura. Dados seus ficam em `dados.local.js`, que o git ignora.

## Ligar a conta e a sincronização

1. Crie um projeto no [Supabase](https://supabase.com).
2. Rode `supabase/schema.sql` e depois `supabase/teste-rls.sql`. O resultado esperado é `Todos os testes de RLS passaram.`
3. Preencha `js/config.js` com a URL do projeto e a chave **pública** (anon ou publishable). Nunca coloque a `service_role`.
4. Para o Google Calendar, preencha também `googleClientId`.

O passo a passo completo, com ameaças, defesas e a lista de tarefas antes de abrir ao público, está em [SEGURANCA.md](SEGURANCA.md).

## Mapa das pastas

```
index.html            Casca do app: carrega CSS e scripts na ordem certa
css/                  Um arquivo por tela, mais base.css com os tokens do visual
js/core.js            Estado, migração, salvar, eventos, roteador
js/*.js               Uma tela ou recurso por arquivo (kanban, vault, sync, gcal...)
js/vendor/            supabase-js, versão fixa
supabase/             Esquema do banco e testes de segurança em SQL
dados.exemplo.js      Dados fictícios de demonstração
assets/, favicon.svg  Ícones do app (PNG) e favicon
fonts/                Geist (OFL), servida pelo próprio site
scripts/publicar.sh   Monta dist/, a pasta publicada
iniciar.bat           Servidor local em 127.0.0.1:8080
docs/                 PRD, sistema de design, convites, e-mails e imagens
docs/auditoria/       Auditorias de código (limpeza, bugs, segurança, Vault) e de telas
CONTRATO.md           Contrato entre os módulos: dados, API e regras de tela
SEGURANCA.md          Modelo de ameaças e checklist de publicação
LEGAL-PENDENCIAS.md   O que falta preencher nos termos e na privacidade
```

## Estado do projeto

Beta fechado, só por convite, publicado em `notes.emanon.com.br` (Cloudflare Pages). Esquema e testes de RLS passaram no Supabase de São Paulo, o cadastro está fechado, o e-mail de acesso sai por SMTP próprio (Resend) e termos e privacidade estão preenchidos. Ainda faltam:

- revisão de `termos.html` e `privacidade.html` por advogado;
- CAPTCHA no login (opcional enquanto o cadastro é fechado);
- testes em dois aparelhos com o site publicado.

## Segurança

- Entrada do usuário é escapada antes de ir para a tela, e a CSP não permite script inline.
- Cada pessoa só lê e grava os próprios registros (RLS forçada).
- Notas do Vault são cifradas no navegador antes de sair.
- Encontrou uma falha? Abra uma issue sem expor dados de ninguém.

## Licença

Todos os direitos reservados. O código e o design não podem ser copiados, modificados nem redistribuídos sem autorização por escrito. Detalhes em [LICENSE](LICENSE).
