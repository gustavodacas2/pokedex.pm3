const pokedex = document.getElementById("pokedex");
const campoPesquisa = document.getElementById("campoPesquisa");
const botaoFavoritos = document.getElementById("botaoFavoritos");
const botaoFiltro = document.getElementById("botaoFiltro");
const menuFiltro = document.getElementById("menuFiltro");
const pokemonSelecionado = document.getElementById("pokemonSelecionado");
const contadorPokemon = document.getElementById("contadorPokemon");

let todosPokemon = [];
let mostrandoFavoritos = false;
let favoritos = JSON.parse(localStorage.getItem("favoritos")) || [];
let requisicaoEvolucao = 0;

const cacheEvolucoes = new Map();

// CARREGAR POKÉMON

async function carregarPokemon() {
    try {
        contadorPokemon.textContent = "Carregando Pokémon...";

        const resposta = await fetch("https://pokeapi.co/api/v2/pokemon?limit=1025");
        const dados = await resposta.json();

        const detalhes = await Promise.all(
            dados.results.map(async pokemon => {
                const respostaPokemon = await fetch(pokemon.url);
                return respostaPokemon.json();
            })
        );

        todosPokemon = detalhes;
        exibirPokemon(todosPokemon);

        const pikachu = todosPokemon.find(pokemon => pokemon.id === 25);
        if (pikachu) selecionarPokemon(pikachu);

    } catch (erro) {
        console.error("Erro ao carregar Pokémon:", erro);
        contadorPokemon.textContent = "Erro ao carregar Pokémon";
    }
}

// EXIBIR LISTA

function exibirPokemon(lista) {
    pokedex.innerHTML = "";

    if (lista.length === 0) {
        pokedex.innerHTML = `<div class="mensagem-inicial">Nenhum Pokémon encontrado.</div>`;
        contadorPokemon.textContent = "Nenhum resultado";
        return;
    }

    contadorPokemon.textContent = `${lista.length} Pokémon`;
    lista.forEach(criarPokemon);
}

// CRIAR CARD

function criarPokemon(pokemon) {
    const card = document.createElement("article");
    card.classList.add("pokemon");
    card.dataset.id = pokemon.id;

    const numero = String(pokemon.id).padStart(3, "0");
    const nome = pokemon.name;
    const imagem = pokemon.sprites.other["official-artwork"].front_default || pokemon.sprites.front_default;
    const estaFavoritado = favoritos.includes(pokemon.id);

    const tipos = pokemon.types.map(tipo => {
        const convertido = converterTipo(tipo.type.name);
        return `<span class="tipo ${convertido.classe}">${convertido.nome}</span>`;
    }).join("");

    card.innerHTML = `
        <div class="pokemon-imagem">
            <span class="numero">#${numero}</span>
            <button class="botao-favoritar-card ${estaFavoritado ? "favoritado" : ""}" title="Favoritar Pokémon">
                ${estaFavoritado ? "★" : "☆"}
            </button>
            <img src="${imagem}" alt="${nome}" loading="lazy">
        </div>
        <h2>${nome}</h2>
        <div class="tipos-card">${tipos}</div>
    `;

    card.addEventListener("click", () => selecionarPokemon(pokemon));

    card.querySelector(".botao-favoritar-card").addEventListener("click", evento => {
        evento.stopPropagation();
        alternarFavorito(pokemon);
    });

    pokedex.appendChild(card);
}

// SELECIONAR POKÉMON

function selecionarPokemon(pokemon) {
    const numero = String(pokemon.id).padStart(3, "0");
    const imagem = pokemon.sprites.other["official-artwork"].front_default || pokemon.sprites.front_default;
    const nome = pokemon.name;
    const estaFavoritado = favoritos.includes(pokemon.id);

    const tipos = pokemon.types.map(tipo => {
        const convertido = converterTipo(tipo.type.name);
        return `<span class="tipo ${convertido.classe}">${convertido.nome}</span>`;
    }).join("");

    pokemonSelecionado.innerHTML = `
        <div class="destaque">
            <div class="destaque-imagem">
                <span class="destaque-numero">#${numero}</span>
                <button class="botao-favoritar-destaque ${estaFavoritado ? "favoritado" : ""}" title="Favoritar Pokémon">
                    ${estaFavoritado ? "★" : "☆"}
                </button>
                <img src="${imagem}" alt="${nome}">
            </div>

            <h2>${nome}</h2>

            <div class="destaque-tipo">${tipos}</div>

            <h3 class="stats-titulo">Base Stats</h3>
            ${criarStats(pokemon)}

            <div id="evolucoesPokemon" class="evolucoes">
                <h3>🌟 Evoluções</h3>
                <p>Carregando evoluções...</p>
            </div>
        </div>
    `;

    pokemonSelecionado.querySelector(".botao-favoritar-destaque").addEventListener("click", () => {
        alternarFavorito(pokemon);
    });

    carregarEvolucoes(pokemon);
}

// STATUS

function criarStats(pokemon) {
    const nomes = {
        hp: "HP",
        attack: "Attack",
        defense: "Defense",
        "special-attack": "Sp. Atk",
        "special-defense": "Sp. Def",
        speed: "Speed"
    };

    return pokemon.stats.map(stat => {
        const valor = stat.base_stat;
        const porcentagem = Math.min(valor, 150) / 150 * 100;

        return `
            <div class="stat">
                <span class="stat-nome">${nomes[stat.stat.name]}</span>
                <span class="stat-valor">${valor}</span>
                <div class="barra">
                    <div style="width: ${porcentagem}%"></div>
                </div>
            </div>
        `;
    }).join("");
}

// EVOLUÇÕES

async function carregarEvolucoes(pokemon) {
    const identificador = ++requisicaoEvolucao;

    try {
        let niveis = cacheEvolucoes.get(pokemon.id);

        if (!niveis) {
            const respostaEspecie = await fetch(pokemon.species.url);
            const especie = await respostaEspecie.json();

            const respostaCadeia = await fetch(especie.evolution_chain.url);
            const cadeia = await respostaCadeia.json();

            const nomesPorNivel = [];

            function percorrerCadeia(item, nivel = 0) {
                if (!nomesPorNivel[nivel]) nomesPorNivel[nivel] = [];

                nomesPorNivel[nivel].push(item.species.name);

                item.evolves_to.forEach(evolucao => {
                    percorrerCadeia(evolucao, nivel + 1);
                });
            }

            percorrerCadeia(cadeia.chain);

            niveis = await Promise.all(
                nomesPorNivel.map(async nomes => {
                    return Promise.all(
                        nomes.map(async nome => {
                            const resposta = await fetch(
                                `https://pokeapi.co/api/v2/pokemon/${nome}`
                            );
                            return resposta.json();
                        })
                    );
                })
            );

            niveis.flat().forEach(evo => {
                cacheEvolucoes.set(evo.id, niveis);
            });
        }

        if (identificador !== requisicaoEvolucao) return;

        const container = document.getElementById("evolucoesPokemon");
        if (!container) return;

        let html = `<h3>🌟 Evoluções</h3>`;

        niveis.forEach((nivel, index) => {
            if (index > 0) {
                html += `<div class="seta-evolucao">↓</div>`;
            }

            html += `<div class="evolucoes-nivel">`;

            nivel.forEach(evo => {
                const imagem = evo.sprites.other["official-artwork"].front_default || evo.sprites.front_default;
                const numero = String(evo.id).padStart(3, "0");

                html += `
                    <div class="evolucao-item ${evo.id === pokemon.id ? "evolucao-atual" : ""}"
                         onclick="selecionarPokemonPorId(${evo.id})">
                        <img src="${imagem}" alt="${evo.name}" loading="lazy">
                        <span>${evo.name}</span>
                        <small>#${numero}</small>
                    </div>
                `;
            });

            html += `</div>`;
        });

        container.innerHTML = html;

    } catch (erro) {
        if (identificador !== requisicaoEvolucao) return;

        console.error("Erro nas evoluções:", erro);

        const container = document.getElementById("evolucoesPokemon");
        if (container) {
            container.innerHTML = `
                <h3>🌟 Evoluções</h3>
                <p>Não foi possível carregar as evoluções.</p>
            `;
        }
    }
}

// SELECIONAR UMA EVOLUÇÃO

async function selecionarPokemonPorId(id) {
    let pokemon = todosPokemon.find(p => p.id === id);

    if (!pokemon) {
        try {
            const resposta = await fetch(`https://pokeapi.co/api/v2/pokemon/${id}`);
            pokemon = await resposta.json();
        } catch (erro) {
            console.error(erro);
            return;
        }
    }

    selecionarPokemon(pokemon);
}

// FAVORITOS

function alternarFavorito(pokemon) {
    const indice = favoritos.indexOf(pokemon.id);

    if (indice === -1) {
        favoritos.push(pokemon.id);
    } else {
        favoritos.splice(indice, 1);
    }

    localStorage.setItem("favoritos", JSON.stringify(favoritos));
    atualizarEstrelas(pokemon);

    if (mostrandoFavoritos && !favoritos.includes(pokemon.id)) {
        mostrarFavoritos();
    }
}

function atualizarEstrelas(pokemon) {
    const estaFavoritado = favoritos.includes(pokemon.id);

    const card = pokedex.querySelector(`.pokemon[data-id="${pokemon.id}"]`);

    if (card) {
        const botao = card.querySelector(".botao-favoritar-card");
        botao.textContent = estaFavoritado ? "★" : "☆";
    }

    const destaque = pokemonSelecionado.querySelector(".botao-favoritar-destaque");

    if (destaque && Number(destaque.dataset.id) === pokemon.id) {
        destaque.textContent = estaFavoritado ? "★" : "☆";
    }
}

function mostrarFavoritos() {
    mostrandoFavoritos = true;

    const lista = todosPokemon.filter(p => favoritos.includes(p.id));

    exibirPokemon(lista);
    botaoFavoritos.textContent = "★";

    if (lista.length > 0) selecionarPokemon(lista[0]);
}

function mostrarTodos() {
    mostrandoFavoritos = false;
    exibirPokemon(todosPokemon);
    botaoFavoritos.textContent = "☆";
}

// PESQUISA

function pesquisarPokemon() {
    const pesquisa = campoPesquisa.value.toLowerCase().trim().replace("#", "");

    mostrandoFavoritos = false;
    botaoFavoritos.textContent = "☆";

    if (!pesquisa) {
        mostrarTodos();
        return;
    }

    const resultados = todosPokemon.filter(pokemon =>
        pokemon.name.toLowerCase().includes(pesquisa) ||
        String(pokemon.id) === pesquisa
    );

    exibirPokemon(resultados);

    if (resultados.length > 0) selecionarPokemon(resultados[0]);
}

// FILTROS

function filtrarPorTipo(tipo) {
    mostrandoFavoritos = false;
    botaoFavoritos.textContent = "☆";

    const resultados = tipo === "todos"
        ? todosPokemon
        : todosPokemon.filter(pokemon =>
            pokemon.types.some(t => t.type.name === tipo)
        );

    exibirPokemon(resultados);

    if (resultados.length > 0) selecionarPokemon(resultados[0]);

    menuFiltro.classList.remove("aberto");
}

// TRADUZIR TIPOS

function converterTipo(tipo) {
    const tipos = {
        normal: { nome: "NORMAL", classe: "normal" },
        fire: { nome: "FOGO", classe: "fogo" },
        water: { nome: "ÁGUA", classe: "agua" },
        electric: { nome: "ELÉTRICO", classe: "eletrico" },
        grass: { nome: "PLANTA", classe: "grama" },
        ice: { nome: "GELO", classe: "gelo" },
        fighting: { nome: "LUTADOR", classe: "lutador" },
        poison: { nome: "VENENO", classe: "veneno" },
        ground: { nome: "TERRA", classe: "terra" },
        flying: { nome: "VOADOR", classe: "voador" },
        psychic: { nome: "PSÍQUICO", classe: "psiquico" },
        bug: { nome: "INSETO", classe: "inseto" },
        rock: { nome: "PEDRA", classe: "pedra" },
        ghost: { nome: "FANTASMA", classe: "fantasma" },
        dragon: { nome: "DRAGÃO", classe: "dragao" },
        dark: { nome: "NOTURNO", classe: "noturno" },
        steel: { nome: "AÇO", classe: "aco" },
        fairy: { nome: "FADA", classe: "fada" }
    };

    return tipos[tipo];
}

// BOTÕES

botaoFiltro.addEventListener("click", () => {
    menuFiltro.classList.toggle("aberto");
});

document.querySelectorAll("#menuFiltro button[data-tipo]").forEach(botao => {
    botao.addEventListener("click", () => {
        campoPesquisa.value = "";
        filtrarPorTipo(botao.dataset.tipo);
    });
});

botaoFavoritos.addEventListener("click", () => {
    if (mostrandoFavoritos) {
        mostrarTodos();
    } else {
        campoPesquisa.value = "";
        mostrarFavoritos();
    }
});

campoPesquisa.addEventListener("input", pesquisarPokemon);

campoPesquisa.addEventListener("keydown", evento => {
    if (evento.key === "Enter") pesquisarPokemon();
});

// INICIAR

carregarPokemon();
