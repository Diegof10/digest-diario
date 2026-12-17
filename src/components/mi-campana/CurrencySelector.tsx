export default function CurrencySelector({ valor = "USD" }: { valor?: "ARS" | "USD" }) {
  return (
    <label>
      Moneda
      <select name="moneda" defaultValue={valor}>
        <option value="USD">USD</option>
        <option value="ARS">ARS</option>
      </select>
    </label>
  );
}
