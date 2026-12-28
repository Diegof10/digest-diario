import type { ReactNode } from "react";

export default function MarkdownChat({ texto }: { texto: string }) {
  const bloques = texto.replace(/\r\n/g, "\n").split(/\n{2,}/);
  return (
    <div className="mc-chat-md">
      {bloques.map((bloque, indice) => (
        <Bloque key={indice} texto={bloque.trim()} />
      ))}
    </div>
  );
}

function Bloque({ texto }: { texto: string }) {
  if (!texto) return null;
  const lineas = texto.split("\n");
  if (lineas.every((linea) => linea.trim().startsWith("|"))) {
    const filas = lineas
      .map((linea) => linea.trim())
      .filter((linea) => !/^\|?\s*:?-{3,}/.test(linea.replace(/\|/g, "").trim()) && !/^\|?\s*[-:| ]+\|?$/.test(linea))
      .map((linea) =>
        linea
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((celda) => celda.trim()),
      );
    if (filas.length === 0) return null;
    const [cabeza, ...cuerpo] = filas;
    return (
      <div className="mc-tabla">
        <table className="mc-table">
          <thead>
            <tr>
              {cabeza.map((celda, indice) => (
                <th key={indice}>{inline(celda)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {cuerpo.map((fila, indice) => (
              <tr key={indice}>
                {fila.map((celda, celdaIndice) => (
                  <td key={celdaIndice}>{inline(celda)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  if (lineas.every((linea) => /^\s*([-*]|\d+\.)\s+/.test(linea))) {
    const ordenada = /^\s*\d+\./.test(lineas[0] ?? "");
    const items = lineas.map((linea) => linea.replace(/^\s*([-*]|\d+\.)\s+/, ""));
    const Lista = ordenada ? "ol" : "ul";
    return (
      <Lista>
        {items.map((item, indice) => (
          <li key={indice}>{inline(item)}</li>
        ))}
      </Lista>
    );
  }
  return <p>{lineas.map((linea, indice) => <span key={indice}>{indice > 0 ? <br /> : null}{inline(linea)}</span>)}</p>;
}

function inline(texto: string): ReactNode[] {
  const partes = texto.split(/(\*\*[^*]+\*\*)/g);
  return partes.map((parte, indice) => {
    if (parte.startsWith("**") && parte.endsWith("**") && parte.length > 4) {
      return <strong key={indice}>{parte.slice(2, -2)}</strong>;
    }
    return <span key={indice}>{parte}</span>;
  });
}
