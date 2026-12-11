import {z} from "zod";

const groupSchema = z.object({
    name: z.string().min(1, { message: "Group name is required." })
});

export { groupSchema };
