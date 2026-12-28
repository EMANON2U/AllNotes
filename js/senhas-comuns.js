(function () {
  'use strict';
  window.App = window.App || {};

  const LISTA = `
password passw senha senhas minhasenha senhaforte senhasegura minhasenhaforte senhanova novasenha mudarsenha trocarsenha senhadovault
senhadocofre senhasecreta senhafacil senhadificil senhaboa minhasenhasecreta senhapadrao senhateste senhamestra senhaforte123
vault meuvault allnotes allnotesvault notas minhasnotas cofre meucofre segredo segredos segredinho privado privada secreto
mypassword passpass password1 passw0rd changeme default letmein letmeinnow welcome welcomehome whatever freedom trustno trustno1
iloveyou iloveu loveme lovelove lovely lover love forever foreveryoung princess princesa principe rockyou babygirl babyboy baby
sweetheart darling honey angel angels blessed beautiful pretty sexy hottie single nothing unknown secret
admin administrator administrador root toor login guest test testing teste testando usuario acesso entrar bemvindo
hello helloworld olamundo ola oi tchau
qwerty qwertyuiop asdfgh asdfghjkl zxcvbnm qazwsx zaqwsx qwer asdf abc abcd abcde abcdef abcabc
monkey dragon master shadow killer hunter ranger jordan harley charlie thomas robert daniel andrew joshua matthew anthony
william jennifer nicole amanda melissa michelle jessica michael ashley superman batman spiderman ironman starwars pokemon
naruto goku minecraft fortnite roblox playstation xbox nintendo
football baseball basketball soccer hockey tennis golf
sunshine chocolate summer winter spring autumn flower purple orange banana cookie cheese pepper ginger coffee matrix
maggie buster tigger bailey snoopy mickey
mustang ferrari corvette mercedes porsche
liverpool arsenal chelsea manchester barcelona realmadrid juventus
computer internet google facebook instagram twitter linkedin youtube netflix samsung iphone apple microsoft windows
linux ubuntu oracle server database system access
correcthorsebatterystaple opensesame superstar rockstar ninja pirate
jesus jesuschrist jesuscristo godisgood heaven deus deusefiel deuseamor deuseperfeito deuseque gloriaadeus obrigadodeus
aleluia amem familia minhafamilia family friends bestfriend amigos amizade
teamo euteamo teamomuito amor meuamor amorzinho amoreterno amorverdadeiro paixao saudade felicidade liberdade esperanca
vidaminha minhavida meubem mozao mozinho benzinho docinho florzinha gatinho gatinha cachorro cachorrinho bebe nenem
brasil brasileiro brasileira saopaulo riodejaneiro minasgerais bahia parana jundiai campinas
flamengo corinthians palmeiras santos saopaulofc gremio internacional cruzeiro atletico vasco botafogo fluminense vitoria
mengao timao verdao tricolor peixe futebol bola
pele neymar ronaldo ronaldinho cristiano messi
maria joao jose ana pedro lucas gabriel rafael mateus matheus gustavo felipe bruno carlos paulo marcos fernanda juliana
patricia aline camila bruna larissa leticia beatriz mariana gabriela julia andre rodrigo eduardo ricardo fernando
abacaxi morango estrela sol lua mar praia verao inverno primavera outono
computador celular qualquer qualquercoisa naosei naolembro esqueci esqueceu
123456 1234567 12345678 123456789 1234567890 12345678910 123456789012 0123456789 987654321 9876543210
111111 000000 121212 123123 654321 666666 696969 112233 159753 147258 147258369 789456123 102030 1020304050 142536 123321
1q2w3e4r 1q2w3e4r5t 1q2w3e4r5t6y 1qaz2wsx zaq12wsx q1w2e3r4 a1b2c3d4 abc123 abc12345 qwe123 qwerty123 asd123
senha123 senha1234 senha12345 admin123 password123 iloveyou123 teste123
`.split(/\s+/).filter(Boolean);
  const comuns = new Set(LISTA);

  const SEQUENCIAS = [
    'abcdefghijklmnopqrstuvwxyz', '01234567890', 'qwertyuiop', 'asdfghjkl', 'zxcvbnm', 'qwertzuiop', 'azertyuiop',
    '1qaz2wsx3edc4rfv5tgb6yhn7ujm8ik9ol0p', 'qazwsxedcrfvtgbyhnujmikolp', '1q2w3e4r5t6y7u8i9o0p', '!@#$%^&*()'
  ];
  const todas = SEQUENCIAS.concat(SEQUENCIAS.map(s => [...s].reverse().join('')));

  const semMarca = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  const semAcento = s => semMarca(s).toLowerCase();
  const LEET = { '@': 'a', '$': 's', '!': 'i', '0': 'o', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b' };
  const trocar = (s, um) => s.replace(/[@$!0134578]/g, c => (c === '1' ? um : LEET[c]));

  function formas(senha) {
    const base = semAcento(senha);
    const so = base.replace(/[^a-z0-9]/g, '');
    const nucleo = base.replace(/^[^a-z@$]+|[^a-z]+$/g, '');
    const f = new Set([so, so.replace(/^[0-9]+|[0-9]+$/g, '')]);
    for (const um of ['i', 'l']) f.add(trocar(nucleo, um).replace(/[^a-z]/g, ''));
    f.delete('');
    return [...f];
  }

  function tem(senha) {
    for (const f of formas(String(senha || ''))) {
      if (comuns.has(f)) return true;
      const rep = /^(.+?)\1+$/.exec(f);
      if (rep && (comuns.has(rep[1]) || rep[1].length < 4)) return true;
    }
    return false;
  }

  function sequencia(senha) {
    const s = semAcento(String(senha || '')).replace(/\s+/g, '');
    let resto = '';
    for (let i = 0; i < s.length;) {
      let maior = 1;
      for (let fim = s.length; fim - i >= 3; fim--) {
        const pedaco = s.slice(i, fim);
        if (todas.some(q => q.includes(pedaco))) { maior = fim - i; break; }
      }
      if (maior < 3) resto += s[i];
      i += maior;
    }
    const sobra = resto.replace(/[^a-z0-9]/g, '');
    return sobra.length < 4 || tem(sobra);
  }

  function sorteada(letras) {
    if (letras.length < 8 || letras === letras.toLowerCase() || letras === letras.toUpperCase()) return false;
    const partes = letras.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+/g);
    const estranha = (p, i) => (p.length === 1 ? i > 0 && i < partes.length - 1 : /[^aeiouy]{4}/i.test(p) || (!/[aeiouy]/i.test(p) && !(i === 0 && p.length === 2)));
    return letras.length / partes.length < 2.6 || letras.replace(/[^aeiouy]/gi, '').length < letras.length / 5 || partes.some(estranha);
  }

  function previsivel(senha) {
    const s = semMarca(String(senha || '')).trim();
    if (s.split(/[\s._,;:@&+-]+/u).filter(p => /\p{L}{2}/u.test(p)).length >= 4) return false;
    const nucleo = s.replace(/[\s._,;:@&+-]+/gu, '').replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
    return nucleo ? /^[a-z]{1,15}$/i.test(nucleo) && !sorteada(nucleo) : [...s].length < 20;
  }

  App.senhasComuns = { tem, sequencia, previsivel };
})();
