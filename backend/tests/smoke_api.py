import sys, io, json
import os; sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app import create_app
import pymysql
import uuid
SUF=uuid.uuid4().hex[:6]
app=create_app(); 
def cli(email,pw):
    c=app.test_client(); r=c.post('/api/v1/auth/login',json={'email':email,'password':pw}); return c,r
res=[]
def chk(name,cond,extra=''):
    res.append(cond); print(('PASS' if cond else 'FAIL'),name,extra if not cond else '')
adm,r=cli('admin@weirdocomics.mx','Admin123!'); chk('login admin',r.status_code==200,r.json)
caj,r=cli('caja1@weirdocomics.mx','Caja123!'); chk('login cajero',r.status_code==200,r.json)
alm,r=cli('almacen@weirdocomics.mx','Almacen123!'); chk('login almacen',r.status_code==200)
c2,r=cli('temporal@weirdocomics.mx','Temp123!'); chk('CP-01 inactivo rechazado',r.status_code==403 and c2.get('/api/v1/auth/me').status_code==401)
c3,r=cli('admin@weirdocomics.mx','mal'); chk('login incorrecto 401',r.status_code==401)
for n,c in (('cajero',caj),('almacen',alm)):
    chk(f'CP-02 reportes 403 {n}',c.get('/api/v1/reportes/resumen').status_code==403 and c.get('/api/v1/reportes/exportar?formato=csv').status_code==403)
r=adm.get('/api/v1/reportes/resumen'); chk('CP-03 reportes admin',r.status_code==200 and r.json['kpis']['tickets']>0 and len(r.json['top_productos'])>0,r.json if r.status_code!=200 else '')
r=adm.get('/api/v1/reportes/resumen?fecha_inicio=2026-12-10&fecha_fin=2026-01-01'); chk('CP-16 rango inválido 422',r.status_code==422,r.json)
r=adm.get('/api/v1/reportes/resumen?fecha_inicio=2020-01-01&id_categoria=2'); chk('filtro categoría',r.status_code==200 and all(x['categoria']=='Manga' for x in r.json['items']))
cats=adm.get('/api/v1/productos/categorias').json['items']; chk('categorias',len(cats)==7)
base={'id_categoria':cats[0]['id_categoria'],'titulo':'Test X','costo':100,'precio':100,'stock':3,'stock_minimo':1}
r=adm.post('/api/v1/productos',json=base); chk('CP-04 precio<=costo 422',r.status_code==422 and r.json['code']=='precio_invalido',r.json)
r=adm.post('/api/v1/productos',json={**base,'precio':150,'isbn_codigo':'ISBN-'+SUF,'imagen_url':'ftp://x'}); chk('imagen inválida 422',r.status_code==422)
r=adm.post('/api/v1/productos',json={**base,'precio':150,'isbn_codigo':'ISBN-'+SUF,'imagen_url':'https://x.test/a.png'}); chk('crear producto',r.status_code==201,r.json); pid=r.json.get('id_producto')
r=adm.post('/api/v1/productos',json={**base,'titulo':'Test Y','precio':150,'isbn_codigo':'ISBN-'+SUF}); chk('CP-05 isbn dup 409',r.status_code==409 and r.json['field']=='isbn_codigo',r.json)
r=adm.get(f'/api/v1/productos/{pid}'); chk('detalle producto imagen_url',r.json['producto']['imagen_url']=='https://x.test/a.png')
r=adm.put(f'/api/v1/productos/{pid}',json={'precio':200,'autor_marca':'Zed'}); chk('PUT producto',r.status_code==200 and r.json['producto']['autor_marca']=='Zed',r.json)
r=caj.post('/api/v1/productos',json={**base,'precio':150}); chk('cajero no crea producto 403',r.status_code==403)
r=adm.get('/api/v1/productos?search=batman'); chk('buscar',r.status_code==200 and r.json['pagination']['page_size']==50 and r.json['items'][0]['imagen_url'])
r=adm.patch(f'/api/v1/productos/{pid}/desactivar'); chk('desactivar producto',r.status_code==200)
# CP-08
r=alm.post('/api/v1/inventario/ajustes',json={'id_producto':1,'tipo':'Entrada','cantidad':5,'motivo':'t'}); chk('CP-08 entrada',r.status_code==200,r.json)
r=alm.post('/api/v1/inventario/ajustes',json={'id_producto':1,'tipo':'Salida','cantidad':9999,'motivo':'x'}); chk('CP-08 salida>stock 422',r.status_code==422,r.json)
r=alm.post('/api/v1/inventario/ajustes',json={'id_producto':1,'tipo':'Entrada','cantidad':1}); chk('CP-05 sin motivo 422',r.status_code==422 and r.json['code']=='motivo_requerido',r.json)
# CP-09
provs=adm.get('/api/v1/proveedores').json['items']; panini=[p for p in provs if p['nombre'].startswith('Panini')][0]
r=adm.patch(f"/api/v1/proveedores/{panini['id_proveedor']}/desactivar"); chk('CP-09 proveedor con pedidos 422',r.status_code==422,r.json)
r=adm.put(f"/api/v1/proveedores/{panini['id_proveedor']}",json={'activo':0,'telefono':'5551234567'}); chk('PUT proveedor no desactiva',r.json['proveedor']['activo']==1)
# CP-10 pedidos
r=adm.post('/api/v1/pedidos',json={'id_proveedor':panini['id_proveedor'],'detalles':[{'id_producto':1,'cantidad':2},{'id_producto':1,'cantidad':3}]}); chk('crear pedido (merge)',r.status_code==201,r.json); ped=r.json.get('id_pedido')
d=adm.get(f'/api/v1/pedidos/{ped}/detalle').json; chk('pedido detalle merged',len(d['items'])==1 and d['items'][0]['cantidad']==5)
r=alm.post(f'/api/v1/pedidos/{ped}/recibir'); chk('recibir Creado 422',r.status_code==422,r.json)
r=alm.patch(f'/api/v1/pedidos/{ped}/enviar'); chk('enviar',r.status_code==200)
s0=adm.get('/api/v1/productos/1').json['producto']['stock']
r=alm.post(f'/api/v1/pedidos/{ped}/recibir'); chk('CP-10 recibir',r.status_code==200,r.json)
chk('stock +5',adm.get('/api/v1/productos/1').json['producto']['stock']==s0+5)
r=alm.post(f'/api/v1/pedidos/{ped}/recibir'); chk('CP-10 reintento 422',r.status_code==422)
# CP-12 venta
prods={p['titulo']:p for p in adm.get('/api/v1/productos?solo_activos=true').json['items']}
mg=prods['Chainsaw Man Vol. 1']; fg=prods['Figura Funko Pop Batman']
v={'forma_pago':'Efectivo','monto_pagado':2000,'detalles':[{'id_producto':mg['id_producto'],'cantidad':3},{'id_producto':mg['id_producto'],'cantidad':2},{'id_producto':fg['id_producto'],'cantidad':1}]}
st0=adm.get(f"/api/v1/productos/{mg['id_producto']}").json['producto']['stock']
r=caj.post('/api/v1/ventas',json=v); chk('CP-12 venta',r.status_code==201,r.json)
t=r.json['ticket']; chk('CP-12 totales',(t['subtotal'],t['descuento'],t['impuestos'],t['total'])==(844+0+399-0,round(169*5*0.1,2),63.84,round(845+399-84.5+63.84,2)) or abs(t['total']-(845+399-84.5+63.84))<0.01,t)
chk('stock descontado',adm.get(f"/api/v1/productos/{mg['id_producto']}").json['producto']['stock']==st0-5)
folio=t['folio']; tk=caj.get(f'/api/v1/ventas/ticket/{folio}').json; chk('CP-14 ticket',tk['ok'] and len(tk['items'])==2 and tk['ticket']['cambio']>0 and tk['pagos'][0]['forma_pago']=='Efectivo',tk)
lst=caj.get('/api/v1/ventas').json; chk('CP-14 listado',lst['items'][0]['folio']==folio and lst['pagination']['page_size']==50)
# CP-13 mixto
v2={'forma_pago':'Mixto','pagos':[{'forma_pago':'Tarjeta','monto':300},{'forma_pago':'Efectivo','monto':200}],'detalles':[{'id_producto':fg['id_producto'],'cantidad':1}]}
r=caj.post('/api/v1/ventas',json=v2); chk('CP-13 mixto',r.status_code==201 and r.json['ticket']['cambio']>0,r.json)
tk=caj.get(f"/api/v1/ventas/ticket/{r.json['ticket']['folio']}").json; chk('CP-13 2 pagos',len(tk['pagos'])==2 and tk['ticket']['forma_pago']=='Mixto')
v3={**v2,'pagos':[{'forma_pago':'Tarjeta','monto':900},{'forma_pago':'Efectivo','monto':100}]}
r=caj.post('/api/v1/ventas',json=v3); chk('CP-13 tarjeta excede 422',r.status_code==422,r.json)
r=caj.post('/api/v1/ventas',json={'forma_pago':'Tarjeta','monto_pagado':1,'detalles':[{'id_producto':fg['id_producto'],'cantidad':1}]}); chk('monto insuficiente 422',r.status_code==422)
r=caj.post('/api/v1/ventas',json={'forma_pago':'Efectivo','monto_pagado':99999,'detalles':[{'id_producto':fg['id_producto'],'cantidad':9999}]}); chk('stock insuficiente 422',r.status_code==422,r.json)
r=alm.get('/api/v1/ventas'); chk('almacén sin ventas 403',r.status_code==403)
# CP-15
conn=pymysql.connect(host='127.0.0.1',user='weirdo_app',password=os.getenv('DB_PASSWORD','app123'),database='weirdo_comics')
cur=conn.cursor()
for q in ("UPDATE venta SET total=1","DELETE FROM venta","DELETE FROM detalle_venta","UPDATE detalle_venta SET cantidad=9"):
    try: cur.execute(q); chk('CP-15 '+q,False)
    except pymysql.err.OperationalError as e: chk('CP-15 '+q,e.args[0]==1142)
# CP-17
for f,m in (('csv','text/csv'),('xls','spreadsheetml')):
    r=adm.get(f'/api/v1/reportes/exportar?formato={f}'); chk('CP-17 reporte '+f,r.status_code==200 and m in r.mimetype and len(r.data)>200)
    r=alm.get(f'/api/v1/inventario/exportar?formato={f}'); chk('CP-17 inventario '+f,r.status_code==200)
r=caj.get('/api/v1/inventario/exportar?formato=csv'); chk('inventario export cajero 403',r.status_code==403)
import openpyxl; wb=openpyxl.load_workbook(io.BytesIO(adm.get('/api/v1/reportes/exportar?formato=xls').data)); chk('xlsx válido',wb.active.max_row>10)
# dashboard
chk('dashboard 403 cajero/almacén',caj.get('/api/v1/dashboard').status_code==403 and alm.get('/api/v1/dashboard').status_code==403)
r=adm.get('/api/v1/dashboard').json; chk('dashboard admin',r['indicadores']['productos_activos']>0 and len(r['ultimas_ventas'])==5 and len(r['ventas_30_dias'])>3,r)
# usuarios
r=adm.post('/api/v1/auth/usuarios',json={'nombre':'Nuevo','email':'nuevo@weirdocomics.mx','password':'Temp1234','id_rol':2}); chk('crear usuario',r.status_code==201,r.json); uid=r.json.get('id_usuario')
n,r=cli('nuevo@weirdocomics.mx','Temp1234'); chk('login nuevo requiere cambio',r.json['user']['requiere_cambio_clave']==1)
r=n.post('/api/v1/auth/cambiar-clave',json={'password_actual':'Temp1234','password_nueva':'Nueva1234'}); chk('cambiar clave',r.status_code==200,r.json)
r=adm.post('/api/v1/auth/usuarios',json={'nombre':'N','email':'nuevo@weirdocomics.mx','password':'Temp1234','id_rol':2}); chk('email dup 409',r.status_code==409)
r=adm.patch(f'/api/v1/auth/usuarios/{uid}/desactivar'); chk('desactivar usuario',r.status_code==200,r.json)
adm_id=adm.get('/api/v1/auth/me').json['user']['id_usuario']
r=adm.patch(f'/api/v1/auth/usuarios/{adm_id}/desactivar'); chk('no auto-desactivar',r.status_code==400)
r=caj.get('/api/v1/auth/usuarios'); chk('usuarios 403 cajero',r.status_code==403)
r=adm.get('/api/productos'); chk('alias /api',r.status_code==200)
# ---- Auditoría fase 2 ----
pp=panini['id_proveedor']
rf='RFC'+SUF.upper()
pb={'nombre':'Prov '+SUF,'rfc':rf,'telefono':'5551112222','email':'a@b.mx'}
r=adm.post('/api/v1/proveedores',json=pb); chk('CP06 crear proveedor',r.status_code==201,r.json); pnew=r.json.get('id_proveedor')
chk('CP06 rfc duplicado 409',adm.post('/api/v1/proveedores',json={**pb,'nombre':'Otro '+SUF}).status_code==409)
for k,v in (('rfc','AB 12'),('rfc',''),('telefono','12345'),('email','malo'),('nombre','')):
    r=adm.post('/api/v1/proveedores',json={**pb,'nombre':'Z'+SUF,'rfc':'ZZZ'+SUF.upper(),k:v}); chk(f'CP06/07 {k}={v!r} 422',r.status_code==422,r.json)
r=adm.get('/api/v1/proveedores'); chk('CP07 rfc en listado',all('rfc' in x for x in r.json['items']))
import datetime as _d
hoy=_d.date.today(); ayer=(hoy-_d.timedelta(days=1)).isoformat(); man=(hoy+_d.timedelta(days=3)).isoformat()
d1={'id_proveedor':pnew,'detalles':[{'id_producto':1,'cantidad':2,'costo_unitario':50}],'fecha_entrega_esperada':man}
for nm,pl in (('sin proveedor',{**d1,'id_proveedor':None}),('sin productos',{**d1,'detalles':[]}),('cantidad 0',{**d1,'detalles':[{'id_producto':1,'cantidad':0,'costo_unitario':5}]}),('precio 0',{**d1,'detalles':[{'id_producto':1,'cantidad':1,'costo_unitario':0}]}),('fecha pasada',{**d1,'fecha_entrega_esperada':ayer})):
    r=alm.post('/api/v1/pedidos',json=pl); chk('CP09 '+nm+' rechazado',r.status_code in (400,422),r.json)
r=alm.post('/api/v1/pedidos',json=d1); chk('CP08 crear pedido',r.status_code==201); pd2=r.json['id_pedido']
dd=alm.get(f'/api/v1/pedidos/{pd2}/detalle').json; chk('CP08 total=cant*precio y fecha',dd['items'][0]['subtotal']==100 and dd['pedido']['fecha_entrega_esperada']==man,dd)
r=adm.patch(f'/api/v1/proveedores/{pnew}/desactivar'); chk('CP07 no inactivar con pedido Creado 422',r.status_code==422,r.json)
r=alm.post('/api/v1/pedidos',json={**d1,'id_proveedor':99999}); chk('pedido proveedor inexistente',r.status_code in (400,422))
alm.patch(f'/api/v1/pedidos/{pd2}/enviar'); alm.post(f'/api/v1/pedidos/{pd2}/recibir')
r=alm.get(f'/api/v1/pedidos/{pd2}/ticket').json['comprobante']; chk('comprobante compra',r['folio']==f'PED-{pd2:04d}' and r['total']==100 and r['pedido']['estado']=='Recibido' and len(r['movimientos'])==1 and r['movimientos'][0]['cantidad']==2,r)
chk('comprobante cajero 403',caj.get(f'/api/v1/pedidos/{pd2}/ticket').status_code==403)
for u in ('/api/v1/proveedores','/api/v1/pedidos','/api/v1/productos/stock-bajo','/api/v1/productos/kardex'):
    chk('cajero 403 '+u,caj.get(u).status_code==403)
chk('cajero productos 200',caj.get('/api/v1/productos').status_code==200)
for t in ('ventas','inventario','proveedores','pedidos'):
    r=adm.get(f'/api/v1/reportes/resumen?tipo={t}'); chk('CP17 resumen '+t,r.status_code==200 and r.json['tipo']==t,r.json)
    for f in ('csv','xls'):
        r=adm.get(f'/api/v1/reportes/exportar?tipo={t}&formato={f}'); chk(f'CP17 exportar {t} {f}',r.status_code==200 and len(r.data)>100)
    chk('CP17 '+t+' 403 almacén',alm.get(f'/api/v1/reportes/resumen?tipo={t}').status_code==403)
chk('CP17 tipo inválido 422',adm.get('/api/v1/reportes/resumen?tipo=x').status_code==422)
r=adm.get('/api/v1/reportes/resumen?tipo=pedidos&fecha_inicio=2030-01-01&fecha_fin=2030-12-31'); chk('CP17 rango sin datos',r.json['total']==0)
inv=adm.get('/api/v1/reportes/resumen?tipo=inventario').json; est={row[1]:row[-1] for row in inv['rows']}
chk('CP04 estados Excedido/Agotado/Crítico/Normal',{'Excedido','Agotado','Crítico','Normal'}<=set(est.values()),set(est.values()))
print(sum(bool(x) for x in res),'/',len(res))
