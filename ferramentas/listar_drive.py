"""Lista os arquivos da pasta pública do Google Drive e grava a lista lida pelo painel.

Sem chave, o navegador consegue ler as planilhas públicas do Drive, mas não consegue listar a pasta (o Google não libera CORS).
Este script faz só a listagem, sem login e sem chave: a pasta precisa estar como "Qualquer pessoa com o link – Leitor".

Uso:  python ferramentas/listar_drive.py [arquivo_de_saida]     (padrão: dados_drive/lista_drive.json)
Só regrava a saída se algum arquivo foi incluído, alterado ou removido. Termina com erro, sem mexer na saída, se a pasta não abrir.
Só biblioteca padrão. Formato de saída igual ao de leitor_drive.gs, mais "verificado_em".
"""
import concurrent.futures, datetime, email.utils, html, json, os, re, sys, time, unicodedata, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = '1oF4pd3-PJO930m6zUQLEZEqhgDeFwi3f'
SUBPASTAS = ('EMPREENDIMENTOS', 'INDICADORES', 'BENEFICIOS')
MIME_PASTA = 'application/vnd.google-apps.folder'
MIME_PLANILHA = 'application/vnd.google-apps.spreadsheet'


def abrir(url, metodo='GET'):
    for tentativa in range(3):
        try:
            req = urllib.request.Request(url, method=metodo, headers={'User-Agent': 'Mozilla/5.0', 'Accept-Language': 'en'})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.headers, r.read()
        except OSError:
            if tentativa == 2:
                raise
            time.sleep(2 * (tentativa + 1))


def listar(id_pasta):
    """Itens de uma pasta pública: id, nome, tipo e data como o Drive mostra."""
    pagina = abrir(f'https://drive.google.com/embeddedfolderview?id={id_pasta}')[1].decode('utf-8')
    if 'flip-entries' not in pagina:
        raise SystemExit(f'A pasta {id_pasta} não abriu como pública, ou o Google mudou o formato da página.')
    itens = []
    for bloco in pagina.split('<div class="flip-entry" id="entry-')[1:]:
        nome = re.search(r'flip-entry-title">(.*?)</div>', bloco, re.S)
        tipo = re.search(r'/type/([\w.+-]+/[\w.+-]+)', bloco)
        data = re.search(r'flip-entry-last-modified"><div>(.*?)</div>', bloco, re.S)
        link = re.search(r'href="([^"]+)"', bloco)
        url = link.group(1) if link else ''
        mime = MIME_PASTA if '/folders/' in url else MIME_PLANILHA if '/spreadsheets/' in url else tipo.group(1) if tipo else ''
        itens.append({'id': bloco.split('"', 1)[0], 'name': html.unescape(nome.group(1)).strip() if nome else '',
                      'mimeType': mime, 'data': data.group(1) if data else ''})
    return itens


def com_data(item):
    """Data do cabeçalho Last-Modified; planilhas Google só têm a data exibida na pasta.

    A primeira leitura de um xlsx pelo Google Planilhas também renova essa data, sem mudar o arquivo."""
    data = item.pop('data')
    if item['mimeType'] != MIME_PLANILHA:
        cab = abrir(f'https://drive.usercontent.google.com/download?id={item["id"]}&export=download', 'HEAD')[0]
        if cab.get('Last-Modified'):
            data = email.utils.parsedate_to_datetime(cab['Last-Modified']).strftime('%Y-%m-%dT%H:%M:%SZ')
    return {**item, 'modifiedTime': data}


def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).upper().strip()


def main():
    saida = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, 'dados_drive', 'lista_drive.json')
    sub = {norm(i['name']): i['id'] for i in listar(PASTA) if i['mimeType'] == MIME_PASTA}
    faltando = [s for s in SUBPASTAS if s not in sub]
    if faltando:
        raise SystemExit('Subpastas não encontradas no Drive: ' + ', '.join(faltando))
    pastas = {}
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        for s in SUBPASTAS:
            itens = [i for i in listar(sub[s]) if i['mimeType'] == MIME_PLANILHA or re.search(r'\.(xlsx|geojson|json)$', i['name'], re.I)]
            pastas[s] = sorted(ex.map(com_data, itens), key=lambda i: (i['name'], i['id']))
    try:
        with open(saida, encoding='utf-8') as f:
            antes = json.load(f).get('pastas')
    except (OSError, ValueError):
        antes = None
    resumo = ', '.join(f'{s}: {len(a)}' for s, a in pastas.items())
    if antes == pastas:
        print('Sem mudanças.', resumo)
        return
    agora = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    os.makedirs(os.path.dirname(os.path.abspath(saida)), exist_ok=True)
    with open(saida, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'verificado_em': agora, 'pastas': pastas}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('Lista atualizada.', resumo)


if __name__ == '__main__':
    main()
