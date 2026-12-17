export default function CurrencySelector({ valor = "USD" }: { valor?: "ARS" | "USD" }) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-[#3d4f44]">Moneda</span>
      <select
        name="moneda"
        defaultValue={valor}
        className="w-full rounded-md border border-[#d5e0d8] bg-white px-3 py-2"
      >
        <option value="USD">USD</option>
        <option value="ARS">ARS</option>
      </select>
    </label>
  );
}
