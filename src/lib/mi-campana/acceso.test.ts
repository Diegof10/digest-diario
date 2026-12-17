import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { etiquetaPlan, mensajeDeIngreso, validarIngreso, validarSolicitud } from "./acceso";

describe("ingreso con clave", () => {
  it("pide correo y clave", () => {
    assert.equal(validarIngreso({ email: "no-es-mail", clave: "secreta" }).ok, false);
    assert.equal(validarIngreso({ email: "prod@campo.com", clave: "   " }).ok, false);
    const ok = validarIngreso({ email: " Prod@Campo.com ", clave: "clave-1" });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.valor.email, "prod@campo.com");
  });

  it("traduce los errores de Auth", () => {
    assert.equal(mensajeDeIngreso({ code: "invalid_credentials" }), "El correo o la clave no coinciden.");
    assert.equal(mensajeDeIngreso({ message: "Email not confirmed" }), "Esta cuenta todavía no está confirmada.");
    assert.equal(
      mensajeDeIngreso({ code: "over_request_rate_limit" }),
      "Demasiados intentos. Probá de nuevo en unos minutos.",
    );
  });
});

describe("solicitud de acceso", () => {
  it("exige el correo y corta los campos largos", () => {
    assert.equal(validarSolicitud(base({ email: "" })).ok, false);
    assert.equal(validarSolicitud(base({ nombre: "a".repeat(121) })).ok, false);
    assert.equal(validarSolicitud(base({ telefono: "1".repeat(41) })).ok, false);
    assert.equal(validarSolicitud(base({ mensaje: "m".repeat(1001) })).ok, false);
    const ok = validarSolicitud(base({ nombre: "  Ana  ", telefono: "", mensaje: "" }));
    assert.equal(ok.ok, true);
    if (ok.ok && !ok.ignorar) {
      assert.equal(ok.valor.nombre, "Ana");
      assert.equal(ok.valor.telefono, null);
    }
  });

  it("el señuelo no guarda el pedido", () => {
    const trampa = validarSolicitud(base({ sitio: "http://spam.test" }));
    assert.equal(trampa.ok, true);
    if (trampa.ok) assert.equal(trampa.ignorar, true);
  });
});

describe("plan", () => {
  it("muestra Demo salvo que sea pago", () => {
    assert.equal(etiquetaPlan("demo"), "Demo");
    assert.equal(etiquetaPlan(null), "Demo");
    assert.equal(etiquetaPlan("pago"), "Pago");
  });
});

function base(parcial: Partial<Parameters<typeof validarSolicitud>[0]>) {
  return {
    email: "ana@campo.com",
    nombre: "",
    telefono: "",
    mensaje: "",
    sitio: "",
    ...parcial,
  };
}
