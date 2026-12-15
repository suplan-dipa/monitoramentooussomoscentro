"""Lista os arquivos da pasta pública do Google Drive e grava a lista lida pelo painel.

Sem chave, o navegador consegue ler as planilhas públicas do Drive, mas não consegue listar a pasta (o Google não libera CORS).
Este script faz só a listagem, sem login e sem chave: a pasta precisa estar como "Qualquer pessoa com o link – Leitor".

Uso:  python ferramentas/listar_drive.py [arquivo_de_saida] [--copiar]     (padrão: dados_drive/lista_drive.json)
Com --copiar, guarda também uma cópia de cada arquivo em arquivos/<id>, ao lado da saída. É assim que o robô do GitHub
(.github/workflows/atualizar-dados.yml) alimenta o painel com os GeoJSON, que o Google não entrega a páginas de outros sites.
Só regrava a saída se algum arquivo foi incluído, alterado ou removido. Termina com erro, sem mexer na saída, se a pasta não abrir.
Só biblioteca padrão. Formato de saída igual ao de leitor_drive.gs, mais "verificado_em".
"""
import concurrent.futures, datetime, email.utils, hashlib, html, json, os, re, sys, time, unicodedata, urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PASTA = '1oF4pd3-PJO930m6zUQLEZEqhgDeFwi3f'
SUBPASTAS = ('EMPREENDIMENTOS', 'INDICADORES', 'BENEFICIOS')
MIME_PASTA = 'application/vnd.google-apps.folder'
MIME_PLANILHA = 'application/vnd.google-apps.spreadsheet'
MAX_BYTES = 25_000_000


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
        ident = bloco.split('"', 1)[0]
        if not re.fullmatch(r'[\w-]+', ident):
            continue
        itens.append({'id': ident, 'name': html.unescape(nome.group(1)).strip() if nome else '',
                      'mimeType': mime, 'data': data.group(1) if data else ''})
    return itens


def completar(item, antes, dir_copias):
    """Acrescenta a data de modificação e, com --copiar, a cópia do arquivo. Só consulta o Drive se a data exibida mudou.

    A primeira leitura de um xlsx pelo Google Planilhas renova o Last-Modified sem mudar o arquivo; por isso, com cópia,
    a data só avança quando o conteúdo muda. Planilhas Google só têm a data exibida na pasta e não são copiadas."""
    if item['mimeType'] == MIME_PLANILHA:
        return {**item, 'modifiedTime': item['data']}
    copia = f'arquivos/{item["id"]}'
    destino = os.path.join(dir_copias, item['id']) if dir_copias else None
    tem_copia = not destino or (antes and antes.get('sha256') and os.path.isfile(destino))
    # arquivo modificado hoje aparece com a hora ("6:58 am"); nos outros dias, com a data
    if antes and tem_copia and antes.get('data') == item['data'] and ':' not in item['data']:
        return {**antes, **item}
    url = f'https://drive.usercontent.google.com/download?id={item["id"]}&export=download'
    try:
        cab = abrir(url, 'HEAD')[0]
        visto = cab.get('Last-Modified', '')
        data = email.utils.parsedate_to_datetime(visto).strftime('%Y-%m-%dT%H:%M:%SZ') if visto else item['data']
        if not destino:
            return {**item, 'modifiedTime': data}
        if antes and tem_copia and antes.get('visto') == visto:
            return {**antes, **item}
        if int(cab.get('Content-Length') or 0) > MAX_BYTES:
            raise OSError('arquivo grande demais')
        cab, corpo = abrir(url)
        if 'text/html' in cab.get('Content-Type', ''):
            raise OSError('o Drive não entregou o arquivo')
    except OSError as e:
        # um arquivo fechado ou recusado não derruba os outros: mantém o que já se sabia dele
        print(f'AVISO: {item["name"]}: {e}')
        return antes
    sha = hashlib.sha256(corpo).hexdigest()
    if antes and antes.get('sha256') == sha:
        data = antes['modifiedTime']
    with open(destino, 'wb') as f:
        f.write(corpo)
    return {**item, 'modifiedTime': data, 'visto': visto, 'sha256': sha, 'copia': copia}


def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c)).upper().strip()


def main():
    args = [a for a in sys.argv[1:] if a != '--copiar']
    saida = os.path.abspath(args[0] if args else os.path.join(RAIZ, 'dados_drive', 'lista_drive.json'))
    dir_copias = os.path.join(os.path.dirname(saida), 'arquivos') if '--copiar' in sys.argv else None
    os.makedirs(dir_copias or os.path.dirname(saida), exist_ok=True)
    try:
        with open(saida, encoding='utf-8') as f:
            antes = json.load(f).get('pastas', {})
    except (OSError, ValueError):
        antes = {}
    conhecidos = {i['id']: i for a in antes.values() for i in a}
    sub = {norm(i['name']): i['id'] for i in listar(PASTA) if i['mimeType'] == MIME_PASTA}
    faltando = [s for s in SUBPASTAS if s not in sub]
    if faltando:
        raise SystemExit('Subpastas não encontradas no Drive: ' + ', '.join(faltando))
    pastas = {}
    with concurrent.futures.ThreadPoolExecutor(6) as ex:
        for s in SUBPASTAS:
            itens = [i for i in listar(sub[s]) if i['mimeType'] == MIME_PLANILHA or re.search(r'\.(xlsx|geojson|json)$', i['name'], re.I)]
            feitos = ex.map(lambda i: completar(i, conhecidos.get(i['id']), dir_copias), itens)
            pastas[s] = sorted((i for i in feitos if i), key=lambda i: (i['name'], i['id']))
    if dir_copias:
        atuais = {i['id'] for a in pastas.values() for i in a}
        for velho in set(os.listdir(dir_copias)) - atuais:
            os.remove(os.path.join(dir_copias, velho))
    resumo = ', '.join(f'{s}: {len(a)}' for s, a in pastas.items())
    if antes == pastas:
        print('Sem mudanças.', resumo)
        return
    agora = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    with open(saida, 'w', encoding='utf-8', newline='\n') as f:
        json.dump({'verificado_em': agora, 'pastas': pastas}, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('Lista atualizada.', resumo)


if __name__ == '__main__':
    main()
