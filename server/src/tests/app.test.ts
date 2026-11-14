import { describe, it, expect } from 'vitest';
import request from 'supertest';
import app from '../app.js';



describe('Express Application', () => {


    it('should return 200 for the health endpoint', async() => {
        const response = await request(app).get('/api/health');

        expect(response.status).toBe(200);
    });

    it("should return 200 for the ready endpoint", async() => {
        const response = await request(app).get('/api/health/ready');


        expect(response.status).toBe(200);
        expect(response.body.message).toBe("API and database are ready");
    })

});