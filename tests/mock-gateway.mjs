const real = globalThis.fetch;
globalThis.fetch = (url, ...args) =>
  String(url).startsWith("https://api.razorpay.com/")
    ? Promise.resolve(
        Response.json(
          url.endsWith("/payments")
            ? {
                items: [
                  {
                    id: "pay_test",
                    order_id: "order_test",
                    amount: 25000,
                    currency: "INR",
                    status: "captured",
                  },
                ],
              }
            : { id: "order_test" },
        ),
      )
    : real(url, ...args);
