import { ComponentFixture, TestBed } from '@angular/core/testing';

import {
  CambioFoto,
  MENSAJE_FOTO_GRANDE,
  MENSAJE_FOTO_TIPO,
  MENSAJE_FOTO_VACIA,
  SelectorFotoPerfilComponent,
  validarArchivoFoto
} from './selector-foto-perfil.component';
import { PROVEEDORES_PRUEBA } from '../../../../testing/proveedores-prueba';
import { IMAGEN_PRUEBA } from '../../../../testing/perfil-prueba';

/** Archivo de `bytes` bytes sin reservar esa memoria (se sobrescribe size) */
function archivo(nombre: string, tipo: string, bytes: number): File {
  const f = new File([new Uint8Array(Math.min(bytes, 1))], nombre, { type: tipo });
  Object.defineProperty(f, 'size', { value: bytes });
  return f;
}

describe('SelectorFotoPerfilComponent (RF-01)', () => {
  let fixture: ComponentFixture<SelectorFotoPerfilComponent>;
  let component: SelectorFotoPerfilComponent;
  let cambios: CambioFoto[];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [SelectorFotoPerfilComponent], providers: PROVEEDORES_PRUEBA }).compileComponents();
    fixture = TestBed.createComponent(SelectorFotoPerfilComponent);
    component = fixture.componentInstance;
    cambios = [];
    component.cambio.subscribe((c) => cambios.push(c));
    fixture.detectChanges();
  });

  function elegir(f: File): void {
    const input = (fixture.nativeElement as HTMLElement).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { value: [f], configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('valida tipo y tamaño según el contrato (JPEG o PNG, de 1 byte a 10 MB)', () => {
    expect(validarArchivoFoto(archivo('a.gif', 'image/gif', 10))).toBe(MENSAJE_FOTO_TIPO);
    expect(validarArchivoFoto(archivo('a.png', 'image/png', 0))).toBe(MENSAJE_FOTO_VACIA);
    expect(validarArchivoFoto(archivo('a.png', 'image/png', 10 * 1024 * 1024))).toBeNull();
    expect(validarArchivoFoto(archivo('a.png', 'image/png', 10 * 1024 * 1024 + 1))).toBe(MENSAJE_FOTO_GRANDE);
    expect(validarArchivoFoto(archivo('a.jpg', 'image/jpeg', 1))).toBeNull();
    // Sin tipo declarado se mira la extensión
    expect(validarArchivoFoto(archivo('a.jpeg', '', 5))).toBeNull();
  });

  it('rechaza un archivo inválido sin emitir cambios y muestra el motivo', () => {
    elegir(archivo('a.gif', 'image/gif', 10));
    expect(cambios).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).querySelector('.selector-foto-error')?.textContent).toContain('JPEG o PNG');
  });

  it('muestra la vista previa del archivo elegido y permite deshacer', () => {
    const f = archivo('yo.png', 'image/png', 100);
    elegir(f);
    expect(cambios).toEqual([{ tipo: 'nueva', archivo: f }]);
    const img = (fixture.nativeElement as HTMLElement).querySelector('.selector-foto-imagen') as HTMLImageElement;
    expect(img.src.startsWith('blob:')).toBeTrue();

    ((fixture.nativeElement as HTMLElement).querySelector('.selector-foto-deshacer') as HTMLButtonElement).click();
    expect(cambios[1]).toEqual({ tipo: 'sin-cambios' });
  });

  it('quitar la foto guardada la marca para eliminar', () => {
    fixture.componentRef.setInput('fotoUrl', IMAGEN_PRUEBA);
    fixture.detectChanges();
    ((fixture.nativeElement as HTMLElement).querySelector('.selector-foto-quitar') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(cambios).toEqual([{ tipo: 'eliminar' }]);
    expect((fixture.nativeElement as HTMLElement).querySelector('.selector-foto-imagen')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('se quitará al guardar');
  });

  it('los botones miden al menos 44 px de alto (RNF-01)', () => {
    fixture.componentRef.setInput('fotoUrl', IMAGEN_PRUEBA);
    fixture.detectChanges();
    const botones = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
    expect(botones.length).toBeGreaterThan(0);
    botones.forEach((b) => expect(b.className).toContain('min-h-[44px]'));
  });
});
