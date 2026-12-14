from playwright.sync_api import sync_playwright
from pathlib import Path
from zipfile import ZipFile
import shutil
from xml.etree import ElementTree as ET
base=Path(__file__).resolve().parent
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True)
 page=b.new_page(viewport={'width':1300,'height':890})
 page.set_default_timeout(6000)
 page.on('pageerror',lambda e:print('PAGE ERROR',e))
 res=page.goto('http://127.0.0.1:3000/')
 assert res.ok
 page.screenshot(path=base/'desktop.png')
 print(page.title(),res.status)
 for i in range(3):
  page.select_option('#platform',str(i))
  for j in range(6):
   page.select_option('#step',str(j))
   content=page.locator('#prompt').inner_text()
   assert 'YS01-'+'XKV'[i] in content and 'ABCDEF'[j]+'　' in content
 with page.expect_download() as dl:
  page.get_by_text('保存离线手册').click()
 dl.value.save_as(base/'offline.html')
 page=b.new_page()
 page.set_default_timeout(6000)
 page.context.set_offline(True)
 page.set_content((base/'offline.html').read_text())
 assert page.locator('.card').count()==3 and page.locator('#step option').count()==6
 with page.expect_download() as dl:
  page.locator('#excel').click()
 assert Path(dl.value.path()).read_bytes()==(base/'preview/pilot.xlsx').read_bytes()
 print(dl.value.suggested_filename)
 page.set_viewport_size({'width':390,'height':830})
 assert page.evaluate("document.body.scrollWidth")<=390
 page.screenshot(path=base/'mobile.png')
 b.close()
with ZipFile(base/'preview/pilot.xlsx') as z:
 assert not z.testzip()
 for k in z.namelist():
  if k.endswith('.xml'):
   doc=ET.fromstring(z.read(k))
   assert not doc.findall(".//{*}c[@t='e']")
 print('verified')
