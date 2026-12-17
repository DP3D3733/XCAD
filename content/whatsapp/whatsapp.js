main();

async function main() {
    const scriptAtivo = await conferirAtivacaoScript();

    if (!scriptAtivo) return;

    inserirBotaoGirarImagem();
    iniciarEscutaFloatingMenu();
    iniciarEscutaMensagensBackground();
    inserirOpcaoExplodirMensagem();
}

async function conferirAtivacaoScript() {
    if (!location.href.includes("web.whatsapp.com")) return false;

    // Retorna uma Promise para aguardar a leitura assíncrona do chrome.storage
    return new Promise((resolve) => {
        chrome.storage.local.get(["ativa", "WhatsApp"], (data) => {
            // Verifica 'ativa'
            if (data.ativa === false) {
                return resolve(false);
            }

            // Verifica 'WhatsApp'
            if (data.WhatsApp === 'desativado') {
                return resolve(false);
            }

            // Se passou em todas as checagens, o script está ativo
            resolve(true);
        });
    });
}

function extractContent(s) {
    var span = document.createElement('span');
    span.innerHTML = s;
    return span.textContent || span.innerText;
};

function inserirBotaoGirarImagem() {
    setInterval(() => {
        if (document.querySelector('button[aria-label="Menos zoom"]') && !document.querySelector('#girarDireita')) {
            const button = document.createElement('button');
            button.setAttribute('id', 'girarDireita');
            button.setAttribute('angulo', 0);
            button.addEventListener('click', function () {
                const angulo = parseInt(this.getAttribute('angulo')) + 90;
                this.setAttribute('angulo', angulo);
                const img = document.querySelector('[draggable="true"]').parentNode.parentNode.parentNode.parentNode;
                img.style.transform = `rotate(${angulo}deg)`;
                img.style.transition = "transform 0.3s ease";
            })
            const fundo = document.body.classList.contains('dark') ? '#ffffffff' : '#000000';
            button.innerHTML = `<svg version="1.0" xmlns="http://www.w3.org/2000/svg"
                width="22.000000pt" height="22.000000pt" viewBox="0 0 512.000000 512.000000"
                preserveAspectRatio="xMidYMid meet">

                <g transform="translate(0.000000,512.000000) scale(0.100000,-0.100000)"
                fill="${fundo}" stroke="">
                <path d="M821 4674 c-182 -49 -343 -217 -380 -396 -8 -37 -11 -434 -9 -1318
                l3 -1265 22 -60 c64 -169 211 -299 384 -340 95 -22 1213 -22 1308 0 93 22 177
                71 251 145 74 74 123 158 145 251 22 96 22 2492 0 2588 -45 190 -197 346 -385
                396 -81 22 -1259 21 -1339 -1z m1337 -223 c68 -31 144 -113 169 -183 17 -50
                18 -116 18 -1288 l0 -1235 -26 -55 c-37 -80 -81 -125 -157 -162 l-67 -33 -595
                0 c-551 0 -599 1 -648 18 -70 25 -152 101 -183 169 l-24 53 0 1255 0 1255 25
                50 c43 86 125 154 215 176 17 4 298 7 625 6 l595 -2 53 -24z"/>
                <path d="M3245 4671 c-49 -31 -453 -444 -465 -475 -23 -60 -9 -79 224 -314
                121 -123 233 -230 248 -238 73 -38 158 6 158 81 0 20 -5 46 -11 58 -6 12 -66
                77 -132 145 l-122 122 322 0 c273 0 328 -2 373 -17 65 -21 142 -89 178 -157
                l27 -51 3 -340 3 -340 -123 121 c-68 67 -133 127 -145 133 -12 6 -38 11 -58
                11 -75 0 -119 -85 -81 -158 8 -15 115 -127 238 -248 235 -233 254 -247 314
                -224 33 13 458 430 480 472 38 72 -6 158 -81 158 -20 0 -46 -5 -58 -11 -12 -6
                -77 -65 -144 -132 l-121 -120 -4 339 c-4 290 -7 347 -22 394 -58 180 -186 308
                -366 366 -47 15 -104 18 -394 22 l-339 4 120 121 c67 67 126 132 132 144 35
                69 -12 153 -86 153 -21 0 -51 -9 -68 -19z"/>
                <path d="M2824 2541 c-44 -27 -60 -77 -41 -124 26 -61 45 -67 199 -67 80 0
                147 5 162 11 60 28 71 122 20 170 -24 23 -33 24 -167 27 -127 2 -145 1 -173
                -17z"/>
                <path d="M3464 2541 c-44 -27 -60 -77 -41 -124 26 -61 45 -67 199 -67 80 0
                147 5 162 11 60 28 71 122 20 170 -24 23 -33 24 -167 27 -127 2 -145 1 -173
                -17z"/>
                <path d="M4104 2541 c-43 -26 -60 -78 -41 -123 20 -49 38 -59 129 -75 168 -29
                263 -127 287 -298 11 -78 36 -111 89 -121 45 -9 96 18 113 57 16 40 7 150 -20
                224 -70 196 -253 336 -460 351 -54 4 -72 2 -97 -15z"/>
                <path d="M4543 1695 c-55 -24 -65 -58 -61 -215 3 -130 4 -140 27 -164 48 -51
                142 -40 170 20 6 15 11 82 11 162 0 154 -6 173 -66 198 -40 17 -41 17 -81 -1z"/>
                <path d="M1343 1055 c-61 -26 -76 -94 -48 -211 47 -199 192 -348 390 -400 61
                -17 146 -18 179 -3 36 17 60 68 52 111 -10 53 -43 78 -121 89 -171 24 -269
                119 -298 287 -16 91 -27 109 -74 129 -39 16 -40 16 -80 -2z"/>
                <path d="M4543 1055 c-40 -17 -58 -53 -67 -129 -8 -69 -55 -165 -99 -202 -49
                -41 -122 -73 -184 -80 -77 -9 -111 -28 -129 -71 -12 -27 -13 -42 -4 -69 18
                -52 53 -74 119 -74 266 0 511 244 511 510 0 65 -17 96 -66 116 -40 17 -41 17
                -81 -1z"/>
                <path d="M2184 621 c-44 -27 -60 -77 -41 -124 26 -61 45 -67 199 -67 80 0 147
                5 162 11 60 28 71 122 20 170 -24 23 -33 24 -167 27 -127 2 -145 1 -173 -17z"/>
                <path d="M2824 621 c-44 -27 -60 -77 -41 -124 26 -61 45 -67 199 -67 80 0 147
                5 162 11 60 28 71 122 20 170 -24 23 -33 24 -167 27 -127 2 -145 1 -173 -17z"/>
                <path d="M3464 621 c-44 -27 -60 -77 -41 -124 26 -61 45 -67 199 -67 80 0 147
                5 162 11 60 28 71 122 20 170 -24 23 -33 24 -167 27 -127 2 -145 1 -173 -17z"/>
                </g>
                </svg>`;
            document.querySelector('button[aria-label="Menos zoom"]').parentNode.parentNode.insertAdjacentElement('beforeBegin', button);

        }
    }, 1000);
}



function createFloatingMenu(x, y, text) {
    removeFloatingMenu();

    const menu = document.createElement("div");
    menu.id = "floating-menu";
    menu.style.position = "absolute";
    menu.style.top = `${y + 30}px`;
    menu.style.left = `${x}px`;
    menu.style.background = "#fff";
    menu.style.border = "1px solid #ccc";
    menu.style.borderRadius = "8px";
    menu.style.padding = "6px 10px";
    menu.style.boxShadow = "0 2px 6px rgba(0,0,0,0.2)";
    menu.style.zIndex = "9999";
    menu.style.fontSize = "14px";
    menu.innerText = `Consultar: "${text.slice(0, 30)}..."`;

    // Controla se o mouse está sobre o menu
    menu.addEventListener("mouseenter", () => isHoveringMenu = true);
    menu.addEventListener("mouseleave", () => isHoveringMenu = false);

    // Clique
    menu.addEventListener("mousedown", (e) => {
        window.open(`https://infoseg.sinesp.gov.br/infoseg2/?q=${encodeURIComponent(text)}`, "_blank");;

    });

    document.body.appendChild(menu);
}


function removeFloatingMenu() {
    const existing = document.getElementById("floating-menu");
    if (existing) existing.remove();
}

function iniciarEscutaFloatingMenu() {
    let isHoveringMenu = false;
    document.addEventListener("selectionchange", () => {
        setTimeout(() => {
            if (isHoveringMenu) return;
            const selection = window.getSelection();
            const selectedText = selection.toString().trim();

            if (selectedText) {
                const range = selection.getRangeAt(0);
                const rect = range.getBoundingClientRect();

                const x = rect.left + window.scrollX;
                const y = rect.bottom + window.scrollY;

                createFloatingMenu(x, y, selectedText);
            } else {
                removeFloatingMenu();
            }
        }, 50); // Espera a seleção "assentar"
    });
}



function base64ToFile(base64, filename, mimeType) {
    const byteString = atob(base64.split(',')[1]);
    const ab = new ArrayBuffer(byteString.length);
    const ia = new Uint8Array(ab);
    for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
    }
    return new File([ab], filename, { type: mimeType });
}

// Função auxiliar que espera até que a caixa de conversa esteja visível na DOM
function aguardarCaixaTexto(timeoutMs = 60000) {
    return new Promise((resolve) => {
        const seletor = 'div[contenteditable="true"][data-tab="10"]';
        const elementoExistente = document.querySelector(seletor);

        // Se já houver um chat aberto, resolve imediatamente
        if (elementoExistente) {
            return resolve(elementoExistente);
        }

        console.log("Nenhum chat aberto. Aguardando o usuário abrir uma conversa...");

        let timerTimeout;

        // Observer escuta alterações na árvore do DOM do WhatsApp
        const observer = new MutationObserver(() => {
            const el = document.querySelector(seletor);
            if (el) {
                observer.disconnect();
                clearTimeout(timerTimeout);
                console.log("Chat detectado! Prosseguindo com o envio...");
                resolve(el);
            }
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });

        // Timeout de segurança para não deixar a Promise pendente indefinidamente
        if (timeoutMs > 0) {
            timerTimeout = setTimeout(() => {
                observer.disconnect();
                console.warn("Tempo limite esgotado aguardando abertura de conversa.");
                resolve(null);
            }, timeoutMs);
        }
    });
}

async function normalizarParaPngFile(blob, nomeArquivo) {
    // Se já for uma imagem válida, garante o MIME type limpo
    if (blob.type && blob.type.startsWith("image/")) {
        return new File([blob], nomeArquivo, { type: blob.type });
    }

    // Fallback: desenha em canvas para gerar um PNG real
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;

    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();

    const pngBlob = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
    );

    return new File([pngBlob], nomeArquivo, { type: "image/png" });
}

async function colarImagensWhatsWeb(imagens) {
    const chatInput = await aguardarCaixaTexto();
    if (!chatInput) return false;

    const urls = [].concat(imagens);

    const arquivos = await Promise.all(
        urls.map(async (url, idx) => {
            const response = await fetch(url);
            if (!response.ok) {
                throw new Error(`Falha ao baixar imagem (${response.status}): ${url}`);
            }
            const rawBlob = await response.blob();
            return normalizarParaPngFile(rawBlob, `imagem_${idx}.png`);
        })
    );

    chatInput.focus();

    const dataTransfer = new DataTransfer();
    arquivos.forEach((file) => dataTransfer.items.add(file));

    const pasteEvent = new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dataTransfer
    });

    chatInput.dispatchEvent(pasteEvent);
    return true;
}

async function confirmarEnvioImagem() {
    await new Promise(resolve => setTimeout(resolve, 600));

    const botaoEnviarMidia = document.querySelector('span[data-icon="send"]') ||
        document.querySelector('div[aria-label="Enviar"]');

    if (botaoEnviarMidia) {
        botaoEnviarMidia.click();
        return true;
    }
    return false;
}

async function enviarTextoCaixaPrincipal(texto) {
    const caixaTexto = await aguardarCaixaTexto();

    if (!caixaTexto) {
        console.error("Caixa de texto principal não encontrada.");
        return;
    }

    caixaTexto.focus();

    const textoLimpo = texto
        .replace(/&nbsp;/g, ' ')
        .trim();

    const htmlFormatado = textoLimpo
        .split('\n')
        .map(linha => linha ? `<div>${linha}</div>` : `<div><br></div>`)
        .join('');

    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/html', htmlFormatado);
    dataTransfer.setData('text/plain', textoLimpo);

    const pasteEvent = new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        clipboardData: dataTransfer
    });

    caixaTexto.dispatchEvent(pasteEvent);
    caixaTexto.dispatchEvent(new Event('input', { bubbles: true }));

    await new Promise(resolve => setTimeout(resolve, 500));

    const botaoEnviar = document.querySelector('button[data-icon="send"],button[aria-label="Enviar"]');
    if (botaoEnviar) {
        botaoEnviar.click();
    }
}

function iniciarEscutaMensagensBackground() {
    chrome.runtime.onMessage.addListener(async (message) => {
        if (message.action === "consultaDados") {
            try {
                let colou = false;

                if (message.imagem) {
                    // Funciona tanto se message.imagem for "http..." quanto ["http...", "http..."]
                    colou = await colarImagensWhatsWeb(message.imagem);
                } else {
                    const chatAberto = await aguardarCaixaTexto();
                    colou = Boolean(chatAberto);
                }

                if (colou) {
                    if (message.imagem) {
                        await confirmarEnvioImagem();
                        await new Promise(resolve => setTimeout(resolve, 2000));
                    }

                    if (message.dadosConsulta) {
                        await enviarTextoCaixaPrincipal(message.dadosConsulta);
                    }
                }
            } catch (error) {
                console.error("Erro ao enviar mensagem:", error);
            }
        }
    });
}

function inserirOpcaoExplodirMensagem() {
    setInterval(() => {
        if (document.querySelector('button[aria-label="Explodir"]')) return;
        const buttonResponder = document.querySelector('button[aria-label="Responder"]');
        if (!buttonResponder) return;
        const buttonExplodirMensagem = buttonResponder.cloneNode('true');
        buttonExplodirMensagem.querySelector('svg').parentNode.innerHTML = `<span aria-hidden="true"><svg viewBox="0 0 24 24" height="18" width="18" preserveAspectRatio="xMidYMid meet" class="" fill="currentColor"><title>ic-explosion</title><path fill="currentColor" d="m12 2 2.4 5.2L20 5.5l-2.6 5.1L22 14l-5.6 1.5L17.5 21 12 18.2 6.5 21l1.1-5.5L2 14l4.6-3.4L4 5.5l5.6 1.7L12 2Zm0 4.8L10.6 9.8l-3.3-.9 1.6 3L6 14l3.3.8-.6 3.2L12 16.3l3.3 1.7-.6-3.2L18 14l-2.9-2.1 1.6-3-3.3.9L12 6.8Z"></path></svg></span>`;
        buttonExplodirMensagem.innerHTML = buttonExplodirMensagem.innerHTML.replaceAll('Responder', 'Explodir');
        buttonExplodirMensagem.setAttribute('aria-label', 'Explodir');
        buttonResponder.insertAdjacentElement('afterend', buttonExplodirMensagem);
        buttonExplodirMensagem.addEventListener('click', () => explodirMensagem());
    }, 100);


}

async function explodirMensagem() {
    const mensagemDiv = document.querySelector(`div[data-id="${MENSAGEMID}"]`);
    if (!mensagemDiv) return;

    const mensagem = mensagemDiv.querySelector('span[data-testid=selectable-text]').innerText;
    const linhas = mensagem.split('\n');

    for (const linha of linhas) {
        await enviarTextoCaixaPrincipal(linha);
        await new Promise(resolve => setTimeout(resolve, 150));
    }

}

let ultimaMensagemAlvo = null;
let MENSAGEMID = '';

function registrarMensagem(e) {
    const msgEl = e.target.closest('[data-id]');
    if (msgEl) {
        ultimaMensagemAlvo = msgEl;
        MENSAGEMID = msgEl.getAttribute('data-id');
    }
}

document.addEventListener('mousedown', registrarMensagem, true);
document.addEventListener('contextmenu', registrarMensagem, true);