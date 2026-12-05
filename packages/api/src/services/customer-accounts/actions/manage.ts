import {
  idParamsSchema,
  managedCustomerDetailSchema,
  managedCustomerListRequestSchema,
  managedCustomerListSchema,
} from "@iskra/shared";
import { Errors, type ActionSchema, type Context } from "moleculer";
import type { PipelineStage } from "mongoose";
import type { z } from "zod";
import { requireAccess, type RequestMeta } from "../../../auth.js";
import { CustomerAccountModel } from "../../../models/customer-account.js";
import { CustomerModel } from "../../../models/customer.js";
import { OrderModel } from "../../../models/order.js";
import { requireModule } from "../../../modules.js";
import { zodParams } from "../../../validation.js";

export const manageList = {
  params: zodParams(managedCustomerListRequestSchema),
  tracing: false,
  async handler(ctx: Context<z.output<typeof managedCustomerListRequestSchema>, RequestMeta>) {
    requireAccess(ctx.meta.user, "customers:read");
    requireModule("storefront");
    const { q, page } = ctx.params;
    const match = q ? new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : undefined;
    const filter: PipelineStage[] = match
      ? [{ $match: { $or: [{ username: match }, { "customer.contact.name": match }] } }]
      : [];
    const [result] = await CustomerAccountModel.aggregate([
      { $project: { customerId: 1, username: 1 } },
      {
        $lookup: {
          from: CustomerModel.collection.name,
          localField: "customerId",
          foreignField: "_id",
          as: "customer",
          pipeline: [{ $project: { "contact.name": 1 } }],
        },
      },
      { $unwind: "$customer" },
      ...filter,
      {
        $facet: {
          items: [
            { $sort: { "customer.contact.name": 1, _id: 1 } },
            { $skip: (page - 1) * 20 },
            { $limit: 20 },
            {
              $project: {
                _id: 0,
                id: { $toString: "$_id" },
                name: "$customer.contact.name",
                username: { $ifNull: ["$username", null] },
              },
            },
          ],
          count: [{ $count: "total" }],
        },
      },
      { $project: { items: 1, total: { $ifNull: [{ $first: "$count.total" }, 0] } } },
    ]);
    return managedCustomerListSchema.parse(result);
  },
} satisfies ActionSchema;

export const manageRead = {
  params: zodParams(idParamsSchema),
  tracing: false,
  async handler(ctx: Context<{ id: string }, RequestMeta>) {
    const staff = requireAccess(ctx.meta.user, "customers:read");
    requireModule("storefront");
    const account = await CustomerAccountModel.findById(ctx.params.id)
      .select("customerId username")
      .lean();
    if (!account) throw new Errors.MoleculerClientError("Customer not found", 404, "NOT_FOUND");

    const [customer, orders] = await Promise.all([
      CustomerModel.findById(account.customerId).select("contact.name").lean(),
      staff.permissions.includes("orders:read")
        ? OrderModel.find({ customerId: account.customerId, source: "WEB", accountOrder: true })
            .select("number status totalMinor createdAt")
            .sort({ createdAt: -1, _id: -1 })
            .limit(50)
            .lean()
        : [],
    ]);
    if (!customer) throw new Errors.MoleculerClientError("Customer not found", 404, "NOT_FOUND");
    return managedCustomerDetailSchema.parse({
      id: ctx.params.id,
      name: customer.contact.name,
      username: account.username ?? null,
      orders: orders.map(({ _id, number, status, totalMinor, createdAt }) => ({
        id: _id.toHexString(),
        number,
        status,
        totalMinor,
        createdAt: createdAt.toISOString(),
      })),
    });
  },
} satisfies ActionSchema;
