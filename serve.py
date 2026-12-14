from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import base64,pathlib,os
base=pathlib.Path(__file__).parent
class Preview(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path.split('?')[0] not in ('/','/index.html'):
   self.send_error(404)
   return
  content=(base/'manual.html').read_bytes().replace(b'EXCELTOKEN',base64.b64encode((base/'preview/pilot.xlsx').read_bytes()))
  self.send_response(200)
  self.send_header('Content-Type','text/html; charset=utf-8')
  self.send_header('Content-Length',str(len(content)))
  self.send_header('Cache-Control','no-store')
  self.end_headers()
  self.wfile.write(content)
if __name__ == '__main__':
 ThreadingHTTPServer((os.getenv('BIND_HOST','127.0.0.1'),int(os.getenv('PORT','3000'))),Preview).serve_forever()
